import { SEPARATE_STATES } from './stateBorders'
import {
    MAP_CANVAS,
    STATE_SHAPES,
    type Canvas,
    type StateShape,
} from './stateShapes'
import { stateOptions } from '@/models/states'

const PATH_ORDER = [
    'AZ',
    'LA',
    'ID',
    'MN',
    'ND',
    'SD',
    'NY',
    'AK',
    'GA',
    'IN',
    'MI',
    'MS',
    'OH',
    'TX',
    'NE',
    'CO',
    'MD',
    'KS',
    'IL',
    'WI',
    'CA',
    'IA',
    'PA',
    'MT',
    'MO',
    'FL',
    'KY',
    'ME',
    'UT',
    'OK',
    'TN',
    'OR',
    'WV',
    'AR',
    'WA',
    'NC',
    'VA',
    'WY',
    'AL',
    'SC',
    'NM',
    'NH',
    'VT',
    'NV',
    'HI',
    'MA',
    'RI',
    'NJ',
    'DE',
    'CT',
    'DC',
]

const nameByAbbr = new Map(
    stateOptions.map(({ value, label }) => [value, label])
)

const SVG_UNITS_PER_GRID_UNIT = 3.5145
const MAINLAND_ORIGIN = { x: 206.4, y: 0.6 }
const CANVAS: Canvas = {
    width: MAP_CANVAS.width * SVG_UNITS_PER_GRID_UNIT,
    height: MAP_CANVAS.height * SVG_UNITS_PER_GRID_UNIT,
}

// Moves Alaska, Hawaii and Puerto Rico left together, so the tip of Alaska (after
// its tail is clipped) touches the left edge of the map.
const INSETS_SHIFT_X = -139.14
// Moves the same three up together (negative is up).
const INSETS_SHIFT_Y = -50

// Alaska sits low enough that it, Hawaii and Puerto Rico line up along the bottom.
const INSET_OFFSETS: Record<string, { dx: number; dy: number }> = {
    AK: { dx: 206 + INSETS_SHIFT_X, dy: 295 + INSETS_SHIFT_Y },
    HI: { dx: 227 + INSETS_SHIFT_X, dy: 240 + INSETS_SHIFT_Y },
}

const round = (value: number) => Math.round(value * 1000) / 1000

function pathBounds(d: string) {
    const xs: number[] = []
    const ys: number[] = []
    for (const [, command, args] of d.matchAll(/([MLHV])([^MLHVZ]*)/g)) {
        const values = args
            .trim()
            .split(/[\s,]+/)
            .map(Number)
        if (command === 'H') xs.push(...values)
        else if (command === 'V') ys.push(...values)
        else values.forEach((value, index) => (index % 2 ? ys : xs).push(value))
    }
    return {
        minX: Math.min(...xs),
        minY: Math.min(...ys),
        maxX: Math.max(...xs),
        maxY: Math.max(...ys),
    }
}

function translatePath(d: string, { dx, dy }: { dx: number; dy: number }) {
    return d.replace(
        /([MLHV])([^MLHVZ]*)/g,
        (_, command: string, args: string) => {
            const shifted = args
                .trim()
                .split(/[\s,]+/)
                .map((value, index) => {
                    if (command === 'H') return round(Number(value) + dx)
                    if (command === 'V') return round(Number(value) + dy)
                    return round(Number(value) + (index % 2 ? dy : dx))
                })
            return `${command}${shifted.join(' ')}`
        }
    )
}

/** Multiplies every coordinate in an M/L/H/V/Z path by `factor`. */
function scalePath(d: string, factor: number) {
    return d.replace(
        /([MLHV])([^MLHVZ]*)/g,
        (_, command: string, args: string) =>
            `${command}${args
                .trim()
                .split(/[\s,]+/)
                .map((value) => round(Number(value) * factor))
                .join(' ')}`
    )
}

// Nudges for states taken from the grid map. Puerto Rico moves right to leave
// more room between it and Hawaii, and a little down.
const GRID_SHAPE_OFFSETS: Record<string, { dx: number; dy: number }> = {
    PR: { dx: 110 + INSETS_SHIFT_X, dy: 25 + INSETS_SHIFT_Y },
}

/**
 * A state the US SVG doesn't include, taken from the grid map and scaled into
 * this canvas. The two canvases have the same proportions, so it keeps the
 * same relative spot (Puerto Rico's inset, bottom centre).
 */
function scaledGridShape(abbr: string): StateShape | undefined {
    const shape = STATE_SHAPES.find((candidate) => candidate.abbr === abbr)
    if (!shape) return undefined
    const factor = SVG_UNITS_PER_GRID_UNIT
    const offset = GRID_SHAPE_OFFSETS[abbr] ?? { dx: 0, dy: 0 }
    return {
        ...shape,
        path: scalePath(shape.path, factor),
        x: round(shape.x * factor + offset.dx),
        y: round(shape.y * factor + offset.dy),
        width: round(shape.width * factor),
        height: round(shape.height * factor),
    }
}

// The far end of the Aleutian chain, in the SVG's own x coordinates. Islands
// entirely west of this are dropped so Alaska takes up less of the bottom row.
const ALASKA_TAIL_CUTOFF_X = 140
// Only islands this far down (along the Aleutian chain) count as the tail, so
// the Bering Sea islands further north are kept.
const ALASKA_TAIL_MIN_Y = 1500

function clipAlaskaTail(d: string) {
    return d
        .split(/(?=M)/)
        .filter((island) => {
            const { maxX, minY } = pathBounds(island)
            return !(maxX < ALASKA_TAIL_CUTOFF_X && minY > ALASKA_TAIL_MIN_Y)
        })
        .join('')
}

export interface UsSvgMap {
    canvas: Canvas
    shapes: StateShape[]
}

/** Where the browser downloads the US map SVG from (public/maps). */
export const US_MAP_SVG_URL = '/maps/united-states.svg'

/**
 * Turns the US map SVG (one `<path>` per state, in `PATH_ORDER`) into state
 * shapes on a canvas the map can lay out, with Alaska and Hawaii moved into
 * insets.
 */
export function parseUsSvgMap(svg: string): UsSvgMap {
    const shapes = [...svg.matchAll(/\sd="([^"]+)"/g)].map(
        ([, rawPath], index): StateShape => {
            const abbr = PATH_ORDER[index]
            const d = abbr === 'AK' ? clipAlaskaTail(rawPath) : rawPath
            const offset = INSET_OFFSETS[abbr] ?? { dx: 0, dy: 0 }
            const bounds = pathBounds(d)
            const minX = bounds.minX + offset.dx
            const minY = bounds.minY + offset.dy
            const shift = { dx: offset.dx - minX, dy: offset.dy - minY }

            return {
                abbr,
                name: nameByAbbr.get(abbr) ?? abbr,
                path: translatePath(d, shift),
                x: round(minX - MAINLAND_ORIGIN.x),
                y: round(minY - MAINLAND_ORIGIN.y),
                width: round(bounds.maxX - bounds.minX),
                height: round(bounds.maxY - bounds.minY),
            }
        }
    )

    const puertoRico = scaledGridShape('PR')
    if (puertoRico) shapes.push(puertoRico)

    shapes.sort((a, b) => b.width * b.height - a.width * a.height)

    // End the canvas at the lowest state (Alaska), so there's no empty band
    // under the insets.
    const bottom = Math.max(...shapes.map(({ y, height }) => y + height))

    return { canvas: { width: CANVAS.width, height: round(bottom) }, shapes }
}

/**
 * The same map with the mainland (the lower 48 and DC) scaled up from its top
 * left corner and shifted right by `shiftX` (a share of the canvas width),
 * into the empty space beside Alaska, Hawaii and Puerto Rico. The three insets
 * stay exactly where they are. The canvas grows to fit.
 */
export function withScaledMainland(
    { shapes, canvas }: UsSvgMap,
    { scale, shiftX }: { scale: number; shiftX: number }
): UsSvgMap {
    const placed = shapes.map((shape): StateShape =>
        SEPARATE_STATES.has(shape.abbr)
            ? shape
            : {
                  ...shape,
                  path: scalePath(shape.path, scale),
                  x: round(shape.x * scale + shiftX * canvas.width),
                  y: round(shape.y * scale),
                  width: round(shape.width * scale),
                  height: round(shape.height * scale),
              }
    )

    return {
        canvas: {
            width: round(Math.max(...placed.map(({ x, width }) => x + width))),
            height: round(
                Math.max(...placed.map(({ y, height }) => y + height))
            ),
        },
        shapes: placed,
    }
}
