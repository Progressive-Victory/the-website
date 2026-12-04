import styles from './stateMap.module.css'
import type { Canvas, StateShape } from './stateShapes'
import { cn } from '@/util'

/** States too small to label on the map itself, as most US maps call out. */
export const SMALL_STATE_CALLOUTS = [
    'VT',
    'NH',
    'MA',
    'RI',
    'CT',
    'NJ',
    'DE',
    'MD',
    'DC',
] as const

/** Extra canvas width, as a share of the map's, for the callout labels. */
export const CALLOUT_GUTTER = 0.105

/** Minimum gap between callout labels, as a share of the canvas height. */
const LABEL_SPACING = 0.06

interface Callout {
    abbr: string
    name: string
    anchorX: number
    anchorY: number
    labelY: number
}

/**
 * Label heights for callouts wanting to sit level with their states, pushed
 * apart so they're at least `spacing` apart and kept inside the canvas.
 */
function spreadLabels(wanted: number[], spacing: number, height: number) {
    const placed: number[] = []
    for (const y of wanted)
        placed.push(Math.max(y, (placed.at(-1) ?? -Infinity) + spacing))

    // Anything pushed off the bottom shifts the whole column back up.
    const overflow = (placed.at(-1) ?? 0) - (height - spacing / 2)
    return overflow > 0
        ? placed.map((y) => Math.max(spacing / 2, y - overflow))
        : placed
}

function layoutCallouts(
    shapes: StateShape[],
    abbrs: readonly string[],
    canvasHeight: number
): Callout[] {
    const anchors = shapes
        .filter((shape) => abbrs.includes(shape.abbr))
        .map(({ abbr, name, x, y, width, height }) => ({
            abbr,
            name,
            anchorX: x + width / 2,
            anchorY: y + height / 2,
        }))
        .sort((a, b) => a.anchorY - b.anchorY)

    const labelYs = spreadLabels(
        anchors.map((anchor) => anchor.anchorY),
        canvasHeight * LABEL_SPACING,
        canvasHeight
    )
    return anchors.map((anchor, index) => ({
        ...anchor,
        labelY: labelYs[index],
    }))
}

/**
 * Leader lines from small states to their abbreviations, in a column to the
 * right of the map. `mapWidth` is where the map ends; `canvas` includes the
 * gutter the labels sit in.
 */
export function StateCallouts({
    shapes,
    abbrs,
    mapWidth,
    canvas,
    selected,
    hovered,
    onHover,
    onToggle,
}: {
    shapes: StateShape[]
    abbrs: readonly string[]
    mapWidth: number
    canvas: Canvas
    selected: string | null
    hovered: string | null
    /** Hovering or focusing a label acts like hovering its state. */
    onHover: (name: string | null) => void
    /** Clicking a label selects (or deselects) its state. */
    onToggle: (name: string) => void
}) {
    const callouts = layoutCallouts(shapes, abbrs, canvas.height)
    const gutter = canvas.width - mapWidth
    const elbowX = mapWidth + gutter * 0.16
    const lineEndX = mapWidth + gutter * 0.4
    const labelX = mapWidth + gutter * 0.48
    // Lines, dots and labels share these, so they change color together.
    const stateClass = (name: string) =>
        cn(
            hovered === name && styles.calloutActive,
            selected === name && styles.calloutSelected
        )
    // With a called-out state selected, only its line and dot stay.
    const calloutSelected = callouts.some(({ name }) => name === selected)
    const lineClass = (name: string) =>
        cn(
            stateClass(name),
            calloutSelected && selected !== name && styles.calloutHidden
        )

    return (
        <>
            <svg
                className={styles.calloutLines}
                viewBox={`0 0 ${canvas.width} ${canvas.height}`}
                preserveAspectRatio="none"
                aria-hidden
            >
                {callouts.map(({ abbr, name, anchorX, anchorY, labelY }) => (
                    <polyline
                        key={abbr}
                        className={lineClass(name)}
                        points={`${anchorX},${anchorY} ${elbowX},${labelY} ${lineEndX},${labelY}`}
                        vectorEffect="non-scaling-stroke"
                    />
                ))}
                {callouts.map(({ abbr, name, anchorX, anchorY }) => (
                    <circle
                        key={`dot-${abbr}`}
                        className={lineClass(name)}
                        cx={anchorX}
                        cy={anchorY}
                        r={canvas.width * 0.003}
                    />
                ))}
            </svg>

            {callouts.map(({ abbr, name, labelY }) => (
                <button
                    type="button"
                    key={`callout-${abbr}`}
                    className={cn(styles.calloutLabel, stateClass(name))}
                    style={{
                        left: `${(labelX / canvas.width) * 100}%`,
                        top: `${(labelY / canvas.height) * 100}%`,
                    }}
                    aria-label={name}
                    aria-pressed={selected === name}
                    onPointerEnter={() => onHover(name)}
                    onPointerLeave={() => onHover(null)}
                    onFocus={() => onHover(name)}
                    onBlur={() => onHover(null)}
                    onClick={() => onToggle(name)}
                >
                    {abbr}
                </button>
            ))}
        </>
    )
}
