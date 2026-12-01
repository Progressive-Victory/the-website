import {
    type Line,
    type LinePointData,
    type BranchPoint,
    type Position,
} from '../api/domain/chart.types'
import {
    lineError,
    isMovablePoint,
    parentLines,
    resolveLineSources,
    childLines,
    incomingLineCount,
} from '../api/domain/lineGraph'
import { convertLinePoint } from '../api/domain/lineOperations'
import type { LinePointCoordinates } from '../canvas/LineEditingContext'
import styles from '../page.module.css'
import { PointInfo, pointGroupId } from './PointInfo'
import {
    AddListButton,
    AddListItem,
    DropdownRow,
    List,
    ListRow,
    NavigationRow,
} from '@/components/common/list'
import { Fragment, useState, type ReactNode } from 'react'
import { FaCodeCommit, FaCodeCompare, FaCodeMerge } from 'react-icons/fa6'
import { FiChevronRight } from 'react-icons/fi'

const pointTypeOptions = [
    { value: 'waypoint', label: 'Waypoint' },
    { value: 'branchpoint', label: 'Branchpoint' },
]

interface PointEntry {
    point: LinePointData
    owner: Line
}

interface FeedGroup {
    id: string
    title: string
    points: PointEntry[]
}

interface PointRowContext {
    lines: Line[]
    positions: Position[]
    branchPoints: BranchPoint[]
    pointCoordinates: LinePointCoordinates
    editing: boolean
    detailPointId?: string
    onChange: (line: Line, branchPoints?: BranchPoint[]) => void
    onDeleteBranchPoint?: (id: string) => void
    selectPoint: (id: string) => void
}

const pointCoordinatesIn = (
    point: LinePointData,
    context: PointRowContext
): { x: number; y: number } | undefined =>
    point.kind === 'branchpoint'
        ? context.branchPoints.find(({ id }) => id === point.id)?.coordinates
        : isMovablePoint(point)
          ? point.coordinates
          : context.pointCoordinates[point.id]

const pointDescriptor = (
    point: LinePointData,
    index: number,
    junction: boolean
) => ({
    title: `Point ${index + 1}${
        junction
            ? ' (Branch)'
            : index === 0
              ? ' (Start Point)'
              : point.kind === 'anchorpoint'
                ? ' (End Point)'
                : ''
    }`,
    typeName:
        point.kind === 'branchpoint'
            ? 'Branchpoint'
            : point.kind === 'waypoint'
              ? 'Waypoint'
              : index === 0
                ? 'Start point'
                : 'End point',
    Icon:
        point.kind === 'branchpoint'
            ? FaCodeMerge
            : point.kind === 'waypoint'
              ? FaCodeCommit
              : FaCodeCompare,
})

const isRemovablePoint = (
    point: LinePointData,
    owner: Line,
    junction: boolean,
    context: PointRowContext
) =>
    point.kind !== 'anchorpoint' &&
    point.id !== owner.points[0]?.id &&
    (!junction ||
        (!!context.onDeleteBranchPoint &&
            incomingLineCount(point.id, context.lines) < 2))

function renderPointRow(
    { point, owner }: PointEntry,
    index: number,
    context: PointRowContext
): ReactNode {
    const { detailPointId, editing, positions, branchPoints } = context
    if (detailPointId && point.id !== detailPointId) return null
    const free = point.kind !== 'anchorpoint'
    const junction =
        point.id === owner.points.at(-1)?.id && point.kind === 'branchpoint'
    const removable = isRemovablePoint(point, owner, junction, context)
    const coordinates = pointCoordinatesIn(point, context)
    const { title, typeName, Icon } = pointDescriptor(point, index, junction)
    const selectPoint = () => context.selectPoint(point.id)
    const groupName = positions.find(
        ({ id }) => id === pointGroupId(point, branchPoints)
    )?.name
    const removePoint = () => {
        if (point.kind === 'branchpoint' && context.onDeleteBranchPoint) {
            context.onDeleteBranchPoint(point.id)
            return
        }
        context.onChange({
            ...owner,
            points: owner.points.filter(({ id }) => id !== point.id),
        })
    }
    const coordinatesLabel = (
        <span className={styles.linePointCoordinates}>
            {(['x', 'y'] as const).map((axis) => (
                <span key={axis} aria-label={axis.toUpperCase()}>
                    {axis.toUpperCase()}:{' '}
                    {coordinates && Number.isFinite(coordinates[axis])
                        ? Math.round(coordinates[axis])
                        : free
                          ? 'Invalid'
                          : 'Measuring...'}
                </span>
            ))}
        </span>
    )
    const pointLabel = (
        <span className={styles.linePointLabel}>
            <span className={styles.linePointTypeIcon}>
                <span role="img" aria-label={typeName} title={typeName}>
                    <Icon aria-hidden="true" />
                </span>
            </span>
            <span>Point {index + 1}</span>
        </span>
    )
    if (editing && removable)
        return (
            <AddListItem
                key={point.id}
                label={`Point ${index + 1}`}
                removeLabel={title}
                onRemove={removePoint}
                accessory={
                    <>
                        {coordinatesLabel}
                        {!detailPointId && (
                            <button
                                type="button"
                                className={styles.linePointOpen}
                                aria-label={`View ${title}`}
                                onClick={selectPoint}
                            >
                                <FiChevronRight aria-hidden="true" />
                            </button>
                        )}
                    </>
                }
            />
        )
    if (detailPointId)
        return (
            <ListRow
                key={point.id}
                label={pointLabel}
                sublabel={groupName}
                value={coordinatesLabel}
            />
        )
    return (
        <NavigationRow
            key={point.id}
            label={pointLabel}
            sublabel={groupName}
            value={coordinatesLabel}
            onClick={selectPoint}
        />
    )
}

const renderPointEntries = (
    entries: PointEntry[],
    offset: number,
    context: PointRowContext
) =>
    entries.map((entry, localIndex) =>
        renderPointRow(entry, offset + localIndex, context)
    )

const renderBranchRows = (
    parent: Line,
    offset: number,
    rendered: Set<string>,
    context: PointRowContext
): ReactNode =>
    childLines(parent, context.lines)
        .filter((child) => !rendered.has(child.id))
        .map((child) => {
            rendered.add(child.id)
            const entries = child.points
                .slice(1)
                .map((point) => ({ point, owner: child }))
            return (
                <Fragment key={child.id}>
                    {renderPointEntries(entries, offset, context)}
                    {renderBranchRows(
                        child,
                        offset + entries.length,
                        rendered,
                        context
                    )}
                </Fragment>
            )
        })

// The straight chain of segments ending at this line, plus the chains feeding
// into its junctions.
function lineChains(
    line: Line,
    lines: Line[],
    positions: Position[]
): { chain: Line[]; feeds: FeedGroup[]; points: PointEntry[] } {
    const visited = new Set<string>()
    const chainTo = (end: Line) => {
        const chain: Line[] = []
        let current: Line | undefined = end
        while (current && !visited.has(current.id)) {
            chain.unshift(current)
            visited.add(current.id)
            const parents = parentLines(current, lines)
            current = parents.length === 1 ? parents[0] : undefined
        }
        return chain
    }
    const chainPoints = (chain: Line[]): PointEntry[] =>
        chain.flatMap((owner, index) =>
            owner.points
                .slice(index === 0 ? 0 : 1)
                .map((point) => ({ point, owner }))
        )
    const chain = chainTo(line)
    const collectFeeds = (head: Line): FeedGroup[] => {
        const parents = parentLines(head, lines)
        if (parents.length < 2) return []
        return parents.flatMap((parent) => {
            if (visited.has(parent.id)) return []
            const feed = chainTo(parent)
            const sourceIds = new Set(
                resolveLineSources(parent, lines).map(
                    ({ positionId }) => positionId
                )
            )
            const names = positions
                .filter(({ id }) => sourceIds.has(id))
                .map(({ name }) => name)
            return [
                ...collectFeeds(feed[0]),
                {
                    id: parent.id,
                    title: `From ${names.join(', ') || 'unknown'}`,
                    points: chainPoints(feed),
                },
            ]
        })
    }
    const feeds = chain[0] ? collectFeeds(chain[0]) : []
    return { chain, feeds, points: chainPoints(chain) }
}

const detailFeedOf = (
    points: PointEntry[],
    feeds: FeedGroup[],
    detailPointId?: string
) =>
    points.some(({ point }) => point.id === detailPointId)
        ? undefined
        : feeds.find(({ points }) =>
              points.some(({ point }) => point.id === detailPointId)
          )?.id

function SelectedPointDetails({
    point,
    line,
    lines,
    positions,
    branchPoints,
    pointCoordinates,
    editing,
    disabled,
    usedBranchPoints,
    onChange,
    onChangePointGroup,
}: {
    point: LinePointData
    line: Line
    lines: Line[]
    positions: Position[]
    branchPoints: BranchPoint[]
    pointCoordinates: LinePointCoordinates
    editing: boolean
    disabled: boolean
    usedBranchPoints?: ReadonlySet<string>
    onChange: (line: Line, branchPoints?: BranchPoint[]) => void
    onChangePointGroup?: (
        pointId: string,
        parentGroupId: number | undefined
    ) => void
}) {
    const typeLabel =
        point.kind === 'waypoint'
            ? 'Waypoint'
            : point.kind === 'branchpoint'
              ? 'Branchpoint'
              : 'Anchor point'
    const typeLocked = disabled || Boolean(usedBranchPoints?.has(point.id))
    const changePointType = (kind: 'waypoint' | 'branchpoint') => {
        const owner = [line, ...lines].find((item) =>
            item.points.slice(1).some(({ id }) => id === point.id)
        )
        if (!owner || point.kind === 'anchorpoint')
            throw new Error('The selected point cannot be converted.')
        const result = convertLinePoint(owner, point.id, kind, branchPoints)
        onChange(result.line, result.branchPoints)
    }
    return (
        <List title="Details">
            {editing &&
            point.kind !== 'anchorpoint' &&
            !usedBranchPoints?.has(point.id) ? (
                <DropdownRow
                    label="Type"
                    editing
                    readOnly={typeLocked}
                    value={point.kind}
                    options={pointTypeOptions}
                    onValueChange={(value) =>
                        changePointType(value as 'waypoint' | 'branchpoint')
                    }
                />
            ) : (
                <ListRow label="Type" value={typeLabel} />
            )}
            <PointInfo
                point={point}
                lines={lines}
                positions={positions}
                branchPoints={branchPoints}
                pointCoordinates={pointCoordinates}
                editing={editing}
                disabled={disabled}
                onChangeGroup={onChangePointGroup}
            />
        </List>
    )
}

export function LineDetails({
    line,
    lines = [],
    positions = [],
    branchPoints = [],
    pointCoordinates,
    editing,
    disabled,
    onChange,
    onChangePointGroup,
    onDelete,
    onAddPoint,
    onDeleteBranchPoint,
    usedBranchPoints,
    selectedPointId: controlledPointId,
    onSelectPoint,
}: {
    line: Line
    lines?: Line[]
    positions?: Position[]
    branchPoints?: BranchPoint[]
    pointCoordinates: LinePointCoordinates
    editing: boolean
    disabled: boolean
    onChange: (line: Line, branchPoints?: BranchPoint[]) => void
    onChangePointGroup?: (
        pointId: string,
        parentGroupId: number | undefined
    ) => void
    onDelete: () => void
    onAddPoint: () => void
    onDeleteBranchPoint?: (id: string) => void
    usedBranchPoints?: ReadonlySet<string>
    selectedPointId?: string | null
    onSelectPoint?: (id: string | null) => void
}) {
    const [localPointId, setLocalPointId] = useState<string | null>(null)
    const selectedPointId =
        controlledPointId === undefined ? localPointId : controlledPointId
    const setSelectedPointId = (id: string | null) => {
        setLocalPointId(id)
        onSelectPoint?.(id)
    }
    const selectedPoint = [line, ...lines]
        .flatMap((owner) => owner.points)
        .find((point) => point.id === selectedPointId)
    const detailPointId = selectedPoint?.id
    const error = lineError(line)
    const { chain, feeds, points } = lineChains(line, lines, positions)
    const detailFeedId = detailFeedOf(points, feeds, detailPointId)
    const rowContext: PointRowContext = {
        lines,
        positions,
        branchPoints,
        pointCoordinates,
        editing,
        detailPointId,
        onChange,
        onDeleteBranchPoint,
        selectPoint: setSelectedPointId,
    }
    const renderedBranches = new Set(chain.map(({ id }) => id))
    return (
        <section
            aria-label={detailPointId ? 'Point details' : 'Line details'}
            className={styles.lineDetails}
        >
            {selectedPoint && (
                <SelectedPointDetails
                    point={selectedPoint}
                    line={line}
                    lines={lines}
                    positions={positions}
                    branchPoints={branchPoints}
                    pointCoordinates={pointCoordinates}
                    editing={editing}
                    disabled={disabled}
                    usedBranchPoints={usedBranchPoints}
                    onChange={onChange}
                    onChangePointGroup={onChangePointGroup}
                />
            )}
            {feeds
                .filter(({ id }) => !detailPointId || id === detailFeedId)
                .map((feed) => (
                    <List
                        key={feed.id}
                        title={detailPointId ? 'Point' : feed.title}
                        editing={editing}
                    >
                        {renderPointEntries(feed.points, 0, rowContext)}
                    </List>
                ))}
            {!detailFeedId && (
                <List
                    title={detailPointId ? 'Point' : 'Line points'}
                    editing={editing}
                >
                    {renderPointEntries(points, 0, rowContext)}
                    {renderBranchRows(
                        line,
                        points.length,
                        renderedBranches,
                        rowContext
                    )}
                    {editing && !detailPointId && (
                        <AddListButton onClick={onAddPoint}>
                            Add point
                        </AddListButton>
                    )}
                </List>
            )}
            {error && <p role="alert">{error}</p>}
            {editing && !detailPointId && (
                <button
                    type="button"
                    className={styles.lineDelete}
                    disabled={disabled}
                    onClick={onDelete}
                >
                    Delete line
                </button>
            )}
        </section>
    )
}
