import {
    PositionTypes,
    isContainerType,
    isGroupType,
    type BranchPoint,
    type Line,
    type Position,
} from '../api/domain/chart.types'
import {
    absoluteCoordinates,
    groupsAt,
    reparentPosition,
} from '../api/domain/chartDocument.operations'
import { canSetParentGroup } from '../canvas/positions.connections'
import { groupTypeOptions, positionTypeLabels } from './positions.list'
import {
    DropdownRow,
    List,
    ListRow,
    StepperRow,
} from '@/components/common/list'
import { FaInfinity } from 'react-icons/fa'

export interface ChartSelection {
    positionIds: number[]
    lineIds: string[]
    pointIds: string[]
}

type Kind = 'position' | 'group' | 'point' | 'line'
type Field = 'seats' | 'type' | 'parent' | 'role'

const fieldsByKind: Record<Kind, Field[]> = {
    position: ['seats', 'parent', 'role'],
    group: ['type', 'parent', 'role'],
    point: ['parent'],
    line: [],
}

const kindLabels: Record<Kind, [string, string]> = {
    position: ['position', 'positions'],
    group: ['group', 'groups'],
    point: ['point', 'points'],
    line: ['line', 'lines'],
}

const MIXED = 'Mixed'

const sharedValue = <T,>(values: T[]): T | typeof MIXED =>
    values.every((value) => value === values[0]) ? values[0] : MIXED

interface SelectedPoint {
    id: string
    coordinates: { x: number; y: number }
    parentGroupId?: number
}

function resolvePoint(
    id: string,
    lines: Line[],
    branchPoints: BranchPoint[]
): SelectedPoint[] {
    for (const line of lines)
        for (const point of line.points)
            if (point.kind === 'waypoint' && point.id === id) return [point]
    const branch = branchPoints.find((point) => point.id === id)
    return branch ? [branch] : []
}

export function MultiSelectionDetails({
    selection,
    positions,
    lines,
    branchPoints,
    editing,
    disabled,
    onReplacePositions,
    onChangePointGroups,
}: {
    selection: ChartSelection
    positions: Position[]
    lines: Line[]
    branchPoints: BranchPoint[]
    editing: boolean
    disabled: boolean
    onReplacePositions: (positions: Position[]) => void
    onChangePointGroups: (groups: Record<string, number | undefined>) => void
}) {
    const byId = new Map(positions.map((position) => [position.id, position]))
    const selected = selection.positionIds.flatMap((id) => byId.get(id) ?? [])
    const members = selected.filter(({ type }) => !isGroupType(type))
    const groups = selected.filter(({ type }) => isGroupType(type))
    const points = selection.pointIds.flatMap((id) =>
        resolvePoint(id, lines, branchPoints)
    )
    const counts: Record<Kind, number> = {
        position: members.length,
        group: groups.length,
        point: points.length,
        line: selection.lineIds.length,
    }
    const kinds = (Object.keys(counts) as Kind[]).filter(
        (kind) => counts[kind] > 0
    )
    const shared = (field: Field) =>
        kinds.every((kind) => fieldsByKind[kind].includes(field))
    const total = kinds.reduce((sum, kind) => sum + counts[kind], 0)
    const summary = kinds
        .map(
            (kind) => `${counts[kind]} ${kindLabels[kind][+(counts[kind] > 1)]}`
        )
        .join(', ')

    const containers = positions.filter(({ type }) => isContainerType(type))
    const validParents = [
        ...selected.map((item) => {
            const overlapping = new Set(
                groupsAt(positions, absoluteCoordinates(positions, item)).map(
                    ({ id }) => id
                )
            )
            return new Set(
                containers
                    .filter(
                        ({ id }) =>
                            (overlapping.has(id) ||
                                id === item.parentGroupId) &&
                            canSetParentGroup(positions, item.id, id)
                    )
                    .map(({ id }) => id)
            )
        }),
        ...points.map(
            (point) =>
                new Set([
                    ...groupsAt(positions, point.coordinates).map(
                        ({ id }) => id
                    ),
                    ...(point.parentGroupId === undefined
                        ? []
                        : [point.parentGroupId]),
                ])
        ),
    ]
    const parentOptions = [
        { value: '', label: 'None' },
        ...containers
            .filter(({ id }) => validParents.every((ids) => ids.has(id)))
            .map(({ id, name }) => ({ value: id, label: name })),
    ]
    const roleOptions = [
        { value: '', label: 'None' },
        ...positions
            .filter(({ type }) => type === PositionTypes.ROLE_GROUP)
            .map(({ id, name }) => ({ value: id, label: name })),
    ]

    const seats = sharedValue(members.map((position) => position.seats))
    const type = sharedValue(groups.map((group) => group.type))
    const parent = sharedValue([
        ...selected.map((item) => item.parentGroupId ?? ''),
        ...points.map((point) => point.parentGroupId ?? ''),
    ])
    const role = sharedValue(selected.map((item) => item.roleGroupId ?? ''))
    const toId = (value: string | number) =>
        value === '' ? undefined : Number(value)

    return (
        <>
            <List title={`${total} items selected`} editing={editing}>
                <ListRow label="Selection" value={summary} />
                {shared('type') && (
                    <DropdownRow
                        label="Type"
                        readOnly={disabled}
                        value={type}
                        placeholder={MIXED}
                        options={groupTypeOptions}
                        onValueChange={(value) =>
                            onReplacePositions(
                                groups.map((group) => ({
                                    ...group,
                                    type: Number(value),
                                }))
                            )
                        }
                    />
                )}
                {shared('seats') && (
                    <StepperRow
                        label="Seats"
                        readOnly={disabled}
                        min={0}
                        value={seats === MIXED ? null : seats}
                        nullLabel={seats === MIXED ? MIXED : 'Uncapped'}
                        nullIcon={
                            seats === null && <FaInfinity aria-hidden="true" />
                        }
                        onValueChange={(value) =>
                            onReplacePositions(
                                members.map((position) => ({
                                    ...position,
                                    seats: value === 0 ? null : value,
                                }))
                            )
                        }
                    />
                )}
                {shared('parent') && (
                    <DropdownRow
                        label="Parent group"
                        readOnly={disabled}
                        value={parent}
                        placeholder={MIXED}
                        options={parentOptions}
                        onValueChange={(value) => {
                            const groupId = toId(value)
                            onReplacePositions(
                                selected.map((item) =>
                                    reparentPosition(positions, item, groupId)
                                )
                            )
                            if (points.length)
                                onChangePointGroups(
                                    Object.fromEntries(
                                        points.map(({ id }) => [id, groupId])
                                    )
                                )
                        }}
                    />
                )}
                {shared('role') && (
                    <DropdownRow
                        label="Role"
                        readOnly={disabled}
                        value={role}
                        placeholder={MIXED}
                        options={roleOptions}
                        onValueChange={(value) =>
                            onReplacePositions(
                                selected.map((item) => ({
                                    ...item,
                                    roleGroupId: toId(value),
                                }))
                            )
                        }
                    />
                )}
            </List>
            <List title="Selected">
                {selected.map((item) => (
                    <ListRow
                        key={item.id}
                        label={item.name || 'Untitled'}
                        value={positionTypeLabels[item.type]}
                    />
                ))}
                {points.length > 0 && (
                    <ListRow
                        label="Line points"
                        value={String(points.length)}
                    />
                )}
                {selection.lineIds.length > 0 && (
                    <ListRow
                        label="Lines"
                        value={String(selection.lineIds.length)}
                    />
                )}
            </List>
        </>
    )
}
