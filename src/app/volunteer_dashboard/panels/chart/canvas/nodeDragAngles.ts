import type {
    BranchPoint,
    Line,
    LinePointData,
} from '../api/domain/chart.types'
import {
    angleNeighbors,
    guidesAt,
    vertexKey,
    type AngleGuideSet,
} from './angleSnap'
import { linePointNodeType } from './linePointNodes'
import type { Point } from './linePoints'
import type { Node } from '@xyflow/react'

type DraggableNode = Pick<Node, 'id' | 'parentId' | 'dragging' | 'type'>

// Dragged position and group nodes plus every node nested inside them.
export function movingNodeIds(nodes: DraggableNode[]): Set<string> {
    const dragging = new Set(
        nodes
            .filter((node) => node.dragging && node.type !== linePointNodeType)
            .map(({ id }) => id)
    )
    if (!dragging.size) return dragging
    const parents = new Map(nodes.map(({ id, parentId }) => [id, parentId]))
    const moving = new Set<string>()
    for (const { id } of nodes) {
        const visited = new Set<string>()
        for (
            let current: string | undefined = id;
            current !== undefined && !visited.has(current);
            current = parents.get(current)
        ) {
            if (dragging.has(current)) {
                moving.add(id)
                break
            }
            visited.add(current)
        }
    }
    return moving
}

// Angle guides for every line point moved by the drag, measured against the
// points that stay put; angles between points moving together do not change.
export function nodeDragAngleGuides(
    lines: Line[],
    branchPoints: BranchPoint[],
    moving: ReadonlySet<string>,
    coordinatesOf: (point: LinePointData) => Point | undefined
): AngleGuideSet {
    const movesWithDrag = (point: LinePointData) => {
        if (point.kind === 'anchorpoint')
            return moving.has(String(point.positionId))
        const parentGroupId =
            point.kind === 'waypoint'
                ? point.parentGroupId
                : branchPoints.find(({ id }) => id === point.id)?.parentGroupId
        return parentGroupId !== undefined && moving.has(String(parentGroupId))
    }
    const staticCoordinatesOf = (point: LinePointData) =>
        movesWithDrag(point) ? undefined : coordinatesOf(point)
    const guides: AngleGuideSet = { vertices: [], snapLines: [] }
    const seen = new Set<string>()
    for (const line of lines)
        for (const point of line.points) {
            const key = vertexKey(point)
            if (seen.has(key)) continue
            seen.add(key)
            if (!movesWithDrag(point)) continue
            const at = coordinatesOf(point)
            if (!at) continue
            const neighbors = angleNeighbors(lines, point, staticCoordinatesOf)
            if (!neighbors.length) continue
            const { vertices, snapLines } = guidesAt(at, neighbors)
            guides.vertices.push(...vertices)
            guides.snapLines.push(...snapLines)
        }
    return guides
}
