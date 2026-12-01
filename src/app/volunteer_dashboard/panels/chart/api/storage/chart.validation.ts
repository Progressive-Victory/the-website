import {
    PositionTypes,
    isContainerType,
    type ChartDocument,
} from '../domain/chart.types'
import {
    lineError,
    hasLineCycle,
    incomingLineCount,
    resolveLineSource,
} from '../domain/lineGraph'
import { zPermission } from 'pv-contracts/data'
import { z } from 'zod'

export const zHandleSide = z.enum(['top', 'right', 'bottom', 'left'])

export const zAnchorPoint = z.strictObject({
    id: z.string(),
    kind: z.literal('anchorpoint'),
    positionId: z.number().int().positive(),
    handle: zHandleSide,
})

export const zWaypoint = z.strictObject({
    id: z.string(),
    kind: z.literal('waypoint'),
    coordinates: z.strictObject({
        x: z.number().finite(),
        y: z.number().finite(),
    }),
    parentGroupId: z.number().int().positive().optional(),
})

const zBranchPointReference = z.strictObject({
    id: z.string().min(1),
    kind: z.literal('branchpoint'),
})

const zBranchPoint = z.strictObject({
    id: z.string().min(1),
    coordinates: z.strictObject({
        x: z.number().finite(),
        y: z.number().finite(),
    }),
    parentGroupId: z.number().int().positive().optional(),
})

const zLine = z.strictObject({
    id: z.string(),
    points: z.array(
        z.discriminatedUnion('kind', [
            zAnchorPoint,
            zWaypoint,
            zBranchPointReference,
        ])
    ),
})

export const zPosition = z.strictObject({
    id: z.number().int().positive(),
    name: z.string(),
    coordinates: z
        .strictObject({ x: z.number().finite(), y: z.number().finite() })
        .optional(),
    type: z.enum(PositionTypes),
    seats: z.number().int().nonnegative().nullable(),
    userIds: z.array(z.number().int()),
    permissions: z.array(zPermission).default([]),
    parentGroupId: z.number().int().positive().optional(),
    groupBounds: z
        .strictObject({
            x: z.number().finite().max(0),
            y: z.number().finite().max(0),
            width: z.number().finite().positive(),
            height: z.number().finite().positive(),
        })
        .optional(),
    groupLinePoints: z
        .array(
            z.discriminatedUnion('kind', [
                zAnchorPoint,
                zWaypoint,
                zBranchPointReference,
            ])
        )
        .optional(),
    hidden: z.boolean().optional(),
})

const zChartDocumentBase = z.strictObject({
    version: z.number().int().positive(),
    positions: z.array(zPosition),
    lines: z.array(zLine),
    branchPoints: z.array(zBranchPoint),
})

type StoredChart = z.infer<typeof zChartDocumentBase>
type StoredPosition = z.infer<typeof zPosition>
type AddIssue = (path: (string | number)[], message: string) => void

function indexPositions(
    positions: StoredPosition[],
    addIssue: AddIssue
): Map<number, StoredPosition> {
    const positionsById = new Map<number, StoredPosition>()
    for (const [index, position] of positions.entries()) {
        if (positionsById.has(position.id))
            addIssue(
                ['positions', index, 'id'],
                `Duplicate position id ${position.id}`
            )
        positionsById.set(position.id, position)
    }
    return positionsById
}

function validateBranchPoints(
    document: StoredChart,
    addIssue: AddIssue
): Set<string> {
    const branchIds = new Set<string>()
    for (const [index, point] of document.branchPoints.entries()) {
        if (branchIds.has(point.id))
            addIssue(
                ['branchPoints', index, 'id'],
                `Duplicate branchpoint id ${point.id}`
            )
        branchIds.add(point.id)
    }
    for (const branch of document.branchPoints) {
        const owners = document.lines.filter((line) =>
            line.points
                .slice(1)
                .some(
                    (point) =>
                        point.kind === 'branchpoint' && point.id === branch.id
                )
        )
        const children = document.lines.filter(
            (line) =>
                line.points[0]?.kind === 'branchpoint' &&
                line.points[0].id === branch.id
        )
        const incomingEnds = owners.every(
            (owner) => owner.points.at(-1)?.id === branch.id
        )
        if (
            owners.length === 0 ||
            (children.length > 0 &&
                (!incomingEnds || owners.length + children.length < 3)) ||
            (children.length === 0 &&
                (owners.length !== 1 ||
                    owners[0]?.points.at(-1)?.id === branch.id))
        )
            addIssue(
                ['branchPoints'],
                `Branchpoint ${branch.id} must be an interior point or a junction joining at least three segments`
            )
    }
    return branchIds
}

function validateLinePoints(
    line: StoredChart['lines'][number],
    index: number,
    branchIds: ReadonlySet<string>,
    pointIds: Set<string>,
    positionsById: ReadonlyMap<number, StoredPosition>,
    addIssue: AddIssue
) {
    for (const [pointIndex, point] of line.points.entries()) {
        if (point.kind === 'branchpoint') {
            if (!branchIds.has(point.id))
                addIssue(
                    ['lines', index, 'points', pointIndex],
                    `Unknown branchpoint ${point.id}`
                )
            continue
        }
        if (branchIds.has(point.id))
            addIssue(
                ['lines', index, 'points', pointIndex, 'id'],
                `Point id ${point.id} conflicts with a branchpoint`
            )
        if (pointIds.has(point.id))
            addIssue(
                ['lines', index, 'points', pointIndex, 'id'],
                `Duplicate point id ${point.id}`
            )
        pointIds.add(point.id)
        if (point.kind !== 'anchorpoint') continue
        if (!positionsById.has(point.positionId))
            addIssue(
                ['lines', index, 'points', pointIndex, 'positionId'],
                `Unknown position ${point.positionId}`
            )
    }
}

function validateLines(
    document: StoredChart,
    branchIds: ReadonlySet<string>,
    positionsById: ReadonlyMap<number, StoredPosition>,
    addIssue: AddIssue
) {
    const lineIds = new Set<string>()
    const linesById = new Map(document.lines.map((line) => [line.id, line]))
    const pointIds = new Set<string>()
    const cyclic = hasLineCycle(document.lines)
    for (const [index, line] of document.lines.entries()) {
        if (lineIds.has(line.id))
            addIssue(['lines', index, 'id'], `Duplicate line id ${line.id}`)
        lineIds.add(line.id)

        const error = lineError(line)
        if (error) addIssue(['lines', index], error)
        const source = line.points[0]
        const end = line.points.at(-1)
        if (end?.kind === 'branchpoint') {
            const outgoing = document.lines.filter((child) => {
                const start = child.points[0]
                return start?.kind === 'branchpoint' && start.id === end.id
            }).length
            if (
                outgoing === 0 ||
                (outgoing === 1 &&
                    incomingLineCount(end.id, document.lines) < 2)
            )
                addIssue(
                    ['lines', index],
                    'A junction must have two outgoing segments or merge two incoming segments'
                )
        }
        if (source?.kind === 'branchpoint') {
            if (!error && (cyclic || !resolveLineSource(line, linesById)))
                addIssue(['lines', index], 'Branch lines cannot form a cycle')
        }
        validateLinePoints(
            line,
            index,
            branchIds,
            pointIds,
            positionsById,
            addIssue
        )
    }
}

function validateGroupMembership(
    positions: StoredPosition[],
    positionsById: ReadonlyMap<number, StoredPosition>,
    addIssue: AddIssue
) {
    for (const [index, position] of positions.entries()) {
        if (position.parentGroupId === undefined) continue
        const parent = positionsById.get(position.parentGroupId)
        if (!parent)
            addIssue(
                ['positions', index, 'parentGroupId'],
                `Unknown parent group ${position.parentGroupId}`
            )
        else if (!isContainerType(parent.type))
            addIssue(
                ['positions', index, 'parentGroupId'],
                `Parent ${parent.id} is not a group`
            )
        if (position.parentGroupId === position.id)
            addIssue(
                ['positions', index, 'parentGroupId'],
                'A group cannot contain itself'
            )
    }

    const visit = (positionId: number, path: Set<number>): boolean => {
        if (path.has(positionId)) return true
        const parentId = positionsById.get(positionId)?.parentGroupId
        if (parentId === undefined || !positionsById.has(parentId))
            return false
        path.add(positionId)
        const cycle = visit(parentId, path)
        path.delete(positionId)
        return cycle
    }
    for (const [index, position] of positions.entries()) {
        if (
            position.parentGroupId !== undefined &&
            positionsById.has(position.parentGroupId) &&
            visit(position.id, new Set())
        )
            addIssue(
                ['positions', index, 'parentGroupId'],
                'Group membership cannot contain a cycle'
            )
    }
}

export const zChartDocument = zChartDocumentBase.superRefine(
    (document, context) => {
        const addIssue: AddIssue = (path, message) =>
            context.addIssue({ code: 'custom', path, message })
        const positionsById = indexPositions(document.positions, addIssue)
        const branchIds = validateBranchPoints(document, addIssue)
        validateLines(document, branchIds, positionsById, addIssue)
        validateGroupMembership(document.positions, positionsById, addIssue)
    }
)

export function validateStoredChartDocument(
    value: unknown
): z.infer<typeof zChartDocument> {
    return zChartDocument.parse(value)
}

export function validateChartDocument(value: unknown): ChartDocument {
    return validateStoredChartDocument(value)
}
