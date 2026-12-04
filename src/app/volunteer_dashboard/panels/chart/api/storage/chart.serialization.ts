import type { ChartDocument, Waypoint } from '../domain/chart.types'
import type { zChartDocument } from './chart.validation'
import type { ChartDocument as ApiChartDocument } from 'pv-contracts/data'
import type { z } from 'zod'

export type StoredChartDocument = z.infer<typeof zChartDocument>

type ApiLinePoint =
    ApiChartDocument['positions'][number]['groupLinePoints'][number]

// The API stores the group membership of line points as the owning group's
// groupLinePoints instead of parentGroupId on the points themselves.
export function toApiChartDocument(document: ChartDocument): ApiChartDocument {
    const groupLinePoints = new Map<number, ApiLinePoint[]>()
    const own = (groupId: number, point: ApiLinePoint) => {
        const points = groupLinePoints.get(groupId) ?? []
        points.push(point)
        groupLinePoints.set(groupId, points)
    }
    const lines = document.lines.map((line) => ({
        id: line.id,
        points: line.points.map((point) => {
            if (point.kind !== 'waypoint') return point
            const { parentGroupId, ...waypoint } = point
            if (parentGroupId !== undefined) own(parentGroupId, waypoint)
            return waypoint
        }),
    }))
    const branchPoints = document.branchPoints.map(
        ({ id, coordinates, parentGroupId }) => {
            if (parentGroupId !== undefined)
                own(parentGroupId, { id, kind: 'branchpoint' })
            return { id, coordinates }
        }
    )
    const positions = document.positions.map((position) => {
        const rest = { ...position }
        delete rest.roleGroupId
        delete rest.hidden
        return {
            ...rest,
            groupLinePoints: groupLinePoints.get(position.id) ?? [],
            hidden: position.hidden ?? false,
        }
    })
    return { version: document.version, positions, lines, branchPoints }
}

export function fromApiChartDocument(
    document: StoredChartDocument
): ChartDocument {
    const parents = new Map<string, number>()
    for (const position of document.positions)
        for (const point of position.groupLinePoints ?? [])
            if (point.kind !== 'anchorpoint') parents.set(point.id, position.id)
    const withParent = <T extends Pick<Waypoint, 'id' | 'parentGroupId'>>(
        point: T
    ): T => {
        const parentGroupId = parents.get(point.id) ?? point.parentGroupId
        return parentGroupId === undefined ? point : { ...point, parentGroupId }
    }
    return {
        version: document.version,
        positions: document.positions.map((position) => {
            const rest = { ...position }
            delete rest.groupLinePoints
            return rest
        }),
        lines: document.lines.map((line) => ({
            id: line.id,
            points: line.points.map((point) =>
                point.kind === 'waypoint' ? withParent(point) : point
            ),
        })),
        branchPoints: document.branchPoints.map(withParent),
    }
}
