import { type Line, type Waypoint } from '../api/domain/chart.types'
import { isMovablePoint } from '../api/domain/lineGraph'

export interface Point {
    x: number
    y: number
}

interface HandleRect {
    id?: string | null
    x: number
    y: number
    width: number
    height: number
}

// Structural subset of React Flow's InternalNode; keeps this module free of
// library type imports.
export interface AnchorHandleNode {
    internals: {
        positionAbsolute: Point
        handleBounds?: {
            source: HandleRect[] | null
            target: HandleRect[] | null
        } | null
    }
}

// The flow coordinates of a position's connection handle.
export function anchorHandleCoordinates(
    internal: AnchorHandleNode | undefined,
    handleId: string
): Point | undefined {
    const bounds = internal?.internals.handleBounds
    const handle = [...(bounds?.source ?? []), ...(bounds?.target ?? [])].find(
        ({ id }) => id === handleId
    )
    if (!internal || !handle) return undefined
    const { x, y } = internal.internals.positionAbsolute
    return {
        x:
            x +
            handle.x +
            (handleId === 'left'
                ? 0
                : handleId === 'right'
                  ? handle.width
                  : handle.width / 2),
        y:
            y +
            handle.y +
            (handleId === 'top'
                ? 0
                : handleId === 'bottom'
                  ? handle.height
                  : handle.height / 2),
    }
}

export function lineVertices(
    line: Line,
    source: Point,
    target: Point
): Point[] {
    return [
        source,
        ...line.points
            .slice(1, -1)
            .flatMap((point) =>
                isMovablePoint(point) ? [point.coordinates] : []
            ),
        target,
    ]
}

export function insertLinePoint(
    line: Line,
    segmentIndex: number,
    coordinates: Point,
    parentGroupId?: number
): Line {
    const point: Waypoint = {
        id: crypto.randomUUID(),
        kind: 'waypoint',
        coordinates,
        ...(parentGroupId !== undefined && { parentGroupId }),
    }
    const points = [...line.points]
    points.splice(segmentIndex + 1, 0, point)
    return { ...line, points }
}

export function closestSegment(vertices: Point[], coordinates: Point): number {
    let nearest = 0
    let distance = Infinity
    for (let index = 0; index < vertices.length - 1; index++) {
        const start = vertices[index]
        const end = vertices[index + 1]
        const dx = end.x - start.x
        const dy = end.y - start.y
        const lengthSquared = dx * dx + dy * dy
        const t =
            lengthSquared === 0
                ? 0
                : Math.max(
                      0,
                      Math.min(
                          1,
                          ((coordinates.x - start.x) * dx +
                              (coordinates.y - start.y) * dy) /
                              lengthSquared
                      )
                  )
        const next = Math.hypot(
            coordinates.x - start.x - t * dx,
            coordinates.y - start.y - t * dy
        )
        if (next < distance) {
            distance = next
            nearest = index
        }
    }
    return nearest
}

export function pointOnSegment(
    vertices: Point[],
    index: number,
    coordinates: Point
): Point {
    const start = vertices[index]
    const end = vertices[index + 1] ?? start
    const dx = end.x - start.x
    const dy = end.y - start.y
    const lengthSquared = dx * dx + dy * dy
    const t =
        lengthSquared === 0
            ? 0
            : Math.max(
                  0,
                  Math.min(
                      1,
                      ((coordinates.x - start.x) * dx +
                          (coordinates.y - start.y) * dy) /
                          lengthSquared
                  )
              )
    return { x: start.x + t * dx, y: start.y + t * dy }
}

export function lineHitboxOutline(vertices: Point[], width: number): string {
    const half = width / 2
    const parts: string[] = []
    vertices.slice(1).forEach((end, index) => {
        const start = vertices[index]
        const length = Math.hypot(end.x - start.x, end.y - start.y)
        if (!length) return
        const nx = (-(end.y - start.y) / length) * half
        const ny = ((end.x - start.x) / length) * half
        parts.push(
            `M ${start.x + nx},${start.y + ny} L ${end.x + nx},${end.y + ny} L ${end.x - nx},${end.y - ny} L ${start.x - nx},${start.y - ny} Z`
        )
    })
    for (const { x, y } of vertices.slice(1, -1))
        parts.push(
            `M ${x + half},${y} A ${half} ${half} 0 1 0 ${x - half},${y} A ${half} ${half} 0 1 0 ${x + half},${y} Z`
        )
    return parts.join(' ')
}
