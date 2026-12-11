import type { StateShape } from './stateShapes'

type Point = [number, number]

interface Segment {
    owner: number
    a: Point
    b: Point
}

export const SEPARATE_STATES = new Set(['AK', 'HI', 'PR'])

const COAST = -1

function ringsOf(path: string) {
    const rings: Point[][] = []
    let ring: Point[] = []
    let x = 0
    let y = 0
    for (const [, command, args] of path.matchAll(/([MLHVZ])([^MLHVZ]*)/g)) {
        const values = args
            .trim()
            .split(/[\s,]+/)
            .filter(Boolean)
            .map(Number)
        if (command === 'M' && ring.length) rings.push(ring)
        if (command === 'M') ring = []
        if (command === 'M' || command === 'L')
            for (let i = 0; i < values.length; i += 2)
                ring.push([(x = values[i]), (y = values[i + 1])])
        if (command === 'H')
            for (const value of values) ring.push([(x = value), y])
        if (command === 'V')
            for (const value of values) ring.push([x, (y = value)])
        if (command === 'Z' && ring.length) rings.push(ring)
        if (command === 'Z') ring = []
    }
    if (ring.length) rings.push(ring)
    return rings
}

function distanceToSegment([px, py]: Point, [ax, ay]: Point, [bx, by]: Point) {
    const dx = bx - ax
    const dy = by - ay
    const lengthSquared = dx * dx + dy * dy
    const t =
        lengthSquared &&
        Math.max(
            0,
            Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared)
        )
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

const round = (value: number) => Number(value.toFixed(3))

export function buildSharedBorders(shapes: StateShape[], tolerance: number) {
    const cellSize = tolerance * 8
    const cells = new Map<string, Segment[]>()
    const cellKey = (cx: number, cy: number) => `${cx},${cy}`

    const meshed = shapes
        .map((shape, owner) => ({ shape, owner }))
        .filter(({ shape }) => !SEPARATE_STATES.has(shape.abbr))
        .map(({ shape, owner }) => ({
            shape,
            owner,
            rings: ringsOf(shape.path),
        }))

    for (const { shape, owner, rings } of meshed) {
        for (const ring of rings) {
            ring.forEach(([lx, ly], index) => {
                const [nx, ny] = ring[(index + 1) % ring.length]
                const a: Point = [lx + shape.x, ly + shape.y]
                const b: Point = [nx + shape.x, ny + shape.y]
                const minX = Math.floor(
                    (Math.min(a[0], b[0]) - tolerance) / cellSize
                )
                const maxX = Math.floor(
                    (Math.max(a[0], b[0]) + tolerance) / cellSize
                )
                const minY = Math.floor(
                    (Math.min(a[1], b[1]) - tolerance) / cellSize
                )
                const maxY = Math.floor(
                    (Math.max(a[1], b[1]) + tolerance) / cellSize
                )
                for (let cx = minX; cx <= maxX; cx++)
                    for (let cy = minY; cy <= maxY; cy++) {
                        const key = cellKey(cx, cy)
                        const bucket = cells.get(key) ?? []
                        bucket.push({ owner, a, b })
                        cells.set(key, bucket)
                    }
            })
        }
    }

    const nearbyStates = (owner: number, point: Point) =>
        (
            cells.get(
                cellKey(
                    Math.floor(point[0] / cellSize),
                    Math.floor(point[1] / cellSize)
                )
            ) ?? []
        )
            .filter(
                (segment) =>
                    segment.owner !== owner &&
                    distanceToSegment(point, segment.a, segment.b) < tolerance
            )
            .map((segment) => segment.owner)

    return meshed.flatMap(({ shape, owner, rings }) => {
        const runsByNeighbor = new Map<number, Point[][]>()
        const addRun = (neighbor: number, run: Point[]) =>
            runsByNeighbor.set(neighbor, [
                ...(runsByNeighbor.get(neighbor) ?? []),
                run,
            ])

        for (const ring of rings) {
            const neighbors = ring.map(([lx, ly], index) => {
                const [nx, ny] = ring[(index + 1) % ring.length]
                const others = nearbyStates(owner, [
                    (lx + nx) / 2 + shape.x,
                    (ly + ny) / 2 + shape.y,
                ])
                if (others.some((other) => other < owner)) return null
                return others.length ? Math.min(...others) : COAST
            })

            if (neighbors.every((neighbor) => neighbor === neighbors[0])) {
                if (neighbors[0] !== null)
                    addRun(neighbors[0], [...ring, ring[0]])
                continue
            }

            const start = neighbors.findIndex(
                (neighbor, index) => neighbor !== neighbors.at(index - 1)
            )
            let run: Point[] = []
            let current: number | null = null
            for (let step = 0; step < ring.length; step++) {
                const index = (start + step) % ring.length
                const neighbor = neighbors[index]
                if (neighbor !== current) {
                    if (current !== null && run.length) addRun(current, run)
                    run = neighbor === null ? [] : [ring[index]]
                    current = neighbor
                }
                if (neighbor !== null) run.push(ring[(index + 1) % ring.length])
            }
            if (current !== null && run.length) addRun(current, run)
        }

        return [...runsByNeighbor].map(([neighbor, runs]) => ({
            key: `${shape.name}-${neighbor}`,
            shape,
            states:
                neighbor === COAST
                    ? [shape.name]
                    : [shape.name, shapes[neighbor].name],
            path: runs
                .map(
                    (run) =>
                        `M${run.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}`
                )
                .join(''),
        }))
    })
}
