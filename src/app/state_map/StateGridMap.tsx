'use client'

import { CALLOUT_GUTTER, StateCallouts } from './StateCallouts'
import { buildSharedBorders, SEPARATE_STATES } from './stateBorders'
import styles from './stateMap.module.css'
import {
    MAP_CANVAS,
    STATE_SHAPES,
    type Canvas,
    type StateShape,
} from './stateShapes'
import { useMemberCounts, type StateCounts } from './useMemberCounts'
import { getMemberCountColor, type CountBucket } from '@/components/Map/util'
import { cn } from '@/util'
import { getBrandColor } from '@/util/theme'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'

const HALO_COLOR = getBrandColor('mapBlue', 300)
/** How long a deselected state keeps its raised layer while it drops back. */
const SETTLE_MS = 158

/** What the map is currently describing: a selected or hovered state, or the total. */
export interface StateMapReadout {
    label: string
    memberCount: number
    /** True when `label` is a clicked (selected) state. */
    selected: boolean
}

/** Tells the parent what the map is describing whenever it changes. */
function useReportReadout(
    selected: string | null,
    hovered: string | null,
    counts: Record<string, number> | undefined,
    total: number | undefined,
    onReadoutChange: ((readout: StateMapReadout) => void) | undefined,
    totalLabel: string
) {
    const state = selected ?? hovered
    const label = state ?? totalLabel
    const memberCount = state ? (counts?.[state] ?? 0) : (total ?? 0)
    const isSelected = selected != null

    useEffect(() => {
        onReadoutChange?.({ label, memberCount, selected: isSelected })
    }, [onReadoutChange, label, memberCount, isSelected])
}

/**
 * Selection that remembers the state that was just deselected for a moment,
 * so it can drop back down above its neighbours instead of under them.
 */
function useSelection() {
    const [selected, setSelected] = useState<string | null>(null)
    const [dropping, setDropping] = useState<Record<string, symbol>>({})

    const toggle = (name: string) => {
        const previous = selected
        const next = previous === name ? null : name
        setSelected(next)
        if (!previous || previous === next) return

        const token = Symbol(previous)
        setDropping((current) => ({ ...current, [previous]: token }))
        setTimeout(
            () =>
                setDropping(({ [previous]: current, ...rest }) =>
                    current === token ? rest : { ...rest, [previous]: current }
                ),
            SETTLE_MS
        )
    }

    const isRaised = (name: string) => name === selected || name in dropping

    return { selected, dropping, toggle, isRaised }
}

/** Positions each state's SVG on the canvas, with room around it for strokes. */
function useLayout(canvas: Canvas) {
    const pad = canvas.width * 0.035

    return {
        viewBoxFor: ({ width, height }: StateShape) =>
            `${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`,
        placement: ({ x, y, width, height }: StateShape) => ({
            left: `${((x - pad) / canvas.width) * 100}%`,
            top: `${((y - pad) / canvas.height) * 100}%`,
            width: `${((width + pad * 2) / canvas.width) * 100}%`,
            height: `${((height + pad * 2) / canvas.height) * 100}%`,
        }),
    }
}

function Readout({
    selected,
    hovered,
    describe,
    totalMemberCount,
}: {
    selected: string | null
    hovered: string | null
    describe: (name: string) => string
    totalMemberCount: number | undefined
}) {
    return (
        <p className={styles.readout} aria-live="polite">
            {selected && (
                <>
                    <span className={styles.selected}>{selected}</span>
                    {`: ${describe(selected)}`}
                </>
            )}
            {!selected && hovered && `${hovered}: ${describe(hovered)}`}
            {!selected && !hovered && `Total Members: ${totalMemberCount ?? 0}`}
        </p>
    )
}

function StateLabels({
    shapes,
    canvas,
    selected,
    skip,
    pinned,
}: {
    shapes: StateShape[]
    canvas: Canvas
    selected: string | null
    /** States labelled elsewhere (e.g. by callouts). */
    skip: readonly string[]
    /** States held at the left edge (see `pinLeft`). */
    pinned: readonly string[]
}) {
    return shapes
        .filter(({ abbr }) => !skip.includes(abbr))
        .map(({ name, abbr, x, y, width, height }) => (
            <span
                key={`label-${abbr}`}
                className={cn(
                    styles.label,
                    selected === name && styles.labelHidden
                )}
                data-pinned={pinned.includes(abbr) || undefined}
                style={{
                    left: `${((x + width / 2) / canvas.width) * 100}%`,
                    top: `${((y + height / 2) / canvas.height) * 100}%`,
                }}
                aria-hidden="true"
            >
                {abbr}
            </span>
        ))
}

interface StateGridMapProps {
    /** State outlines to draw; defaults to the grid map. */
    shapes?: StateShape[]
    /** Coordinate space `shapes` are placed in; defaults to the grid map's. */
    canvas?: Canvas
    /** Fill each state by its member count; otherwise use the default fill. */
    colorByMembers?: boolean
    className?: string
    /**
     * Receives the readout instead of the map drawing it below itself, so a
     * parent can show it elsewhere.
     */
    onReadoutChange?: (readout: StateMapReadout) => void
    /** Faint background grid behind the states. */
    showGrid?: boolean
    /** State abbreviations drawn on the map. */
    showLabels?: boolean
    /**
     * Scale to fit the parent's height as well as its width (the parent must
     * have a height), instead of taking its height from its width.
     */
    fit?: boolean
    /**
     * With `fit`, when the map is narrower than its space and aligned away from
     * the left (e.g. right-aligned), these states (abbreviations, e.g. Alaska
     * and Hawaii) stay at the left edge of the space anyway.
     */
    pinLeft?: readonly string[]
    /**
     * Abbreviations of states to label in a column to the right of the map,
     * with leader lines (e.g. `SMALL_STATE_CALLOUTS`). Widens the canvas to
     * make room.
     */
    callouts?: readonly string[]
    /**
     * Counts to color and describe states by, instead of member counts
     * (`undefined` while they load). Member counts aren't fetched when set.
     */
    counts?: { data: StateCounts | undefined }
    /** Readout label when no state is hovered or selected. */
    totalLabel?: string
    /** Color ranges for the counts; defaults to the member ranges. */
    colorBuckets?: readonly CountBucket[]
    /**
     * Picks each state's fill from its count and abbreviation, instead of
     * color ranges. Wins over `colorBuckets`.
     */
    colorFor?: (count: number | undefined, abbr: string) => string
}

export function StateGridMap({
    shapes = STATE_SHAPES,
    canvas = MAP_CANVAS,
    colorByMembers = true,
    className,
    showGrid = true,
    showLabels = false,
    onReadoutChange,
    fit = false,
    pinLeft = [],
    callouts = [],
    counts,
    totalLabel = 'Total Members',
    colorBuckets,
    colorFor,
}: StateGridMapProps = {}) {
    const [hovered, setHovered] = useState<string | null>(null)
    const { selected, dropping, toggle, isRaised } = useSelection()
    // The map keeps its coordinates; callouts get a gutter on the right.
    const layoutCanvas = useMemo(
        () =>
            callouts.length > 0
                ? {
                      width: canvas.width * (1 + CALLOUT_GUTTER),
                      height: canvas.height,
                  }
                : canvas,
        [callouts.length, canvas]
    )
    const { viewBoxFor, placement } = useLayout(layoutCanvas)
    const memberCountQuery = useMemberCounts(!counts)
    const countData = counts ? counts.data : memberCountQuery.data

    const stateMemberCounts = countData?.states
    const totalMemberCount = countData?.total

    // Neighbouring states share one dashed border instead of two overlapping ones.
    const borders = useMemo(
        () => buildSharedBorders(shapes, canvas.width * 0.002),
        [shapes, canvas.width]
    )

    const describe = (name: string) =>
        `${stateMemberCounts?.[name] ?? 0} members`

    useReportReadout(
        selected,
        hovered,
        stateMemberCounts,
        totalMemberCount,
        onReadoutChange,
        totalLabel
    )

    return (
        <div
            className={cn(
                styles.wrapper,
                fit && styles.fit,
                pinLeft.length > 0 && styles.pinLeft,
                className
            )}
        >
            <div
                className={cn(styles.grid, !showGrid && styles.noGrid)}
                style={
                    {
                        aspectRatio: `${layoutCanvas.width} / ${layoutCanvas.height}`,
                        '--map-ratio': layoutCanvas.width / layoutCanvas.height,
                    } as CSSProperties
                }
            >
                {/* A soft outline behind every state; it rises with the selected one. */}
                {shapes.map((shape) => (
                    <svg
                        key={`halo-${shape.name}`}
                        viewBox={viewBoxFor(shape)}
                        preserveAspectRatio="none"
                        className={cn(
                            styles.state,
                            styles.haloFrame,
                            selected === shape.name && styles.lifted
                        )}
                        style={placement(shape)}
                        data-pinned={pinLeft.includes(shape.abbr) || undefined}
                        aria-hidden
                    >
                        <path
                            d={shape.path}
                            className={styles.halo}
                            fill={HALO_COLOR}
                            stroke={HALO_COLOR}
                        />
                    </svg>
                ))}

                {shapes.map((shape) => {
                    const { name, abbr, path } = shape
                    const isSelected = selected === name

                    return (
                        <svg
                            key={name}
                            viewBox={viewBoxFor(shape)}
                            preserveAspectRatio="none"
                            className={cn(
                                styles.state,
                                isSelected && styles.lifted,
                                !isSelected &&
                                    name in dropping &&
                                    styles.dropping
                            )}
                            data-pinned={pinLeft.includes(abbr) || undefined}
                            style={
                                {
                                    ...placement(shape),
                                    '--state-fill': colorByMembers
                                        ? (colorFor?.(
                                              stateMemberCounts?.[name],
                                              shape.abbr
                                          ) ??
                                          getMemberCountColor(
                                              stateMemberCounts?.[name],
                                              colorBuckets
                                          ))
                                        : undefined,
                                } as CSSProperties
                            }
                        >
                            <path
                                d={path}
                                role="button"
                                tabIndex={0}
                                aria-label={name}
                                aria-pressed={isSelected}
                                className={cn(
                                    styles.shape,
                                    !SEPARATE_STATES.has(abbr) && styles.meshed
                                )}
                                onPointerEnter={() => setHovered(name)}
                                onPointerLeave={() => setHovered(null)}
                                onFocus={() => setHovered(name)}
                                onBlur={() => setHovered(null)}
                                onClick={() => toggle(name)}
                                onKeyDown={(event) => {
                                    if (
                                        event.key !== 'Enter' &&
                                        event.key !== ' '
                                    )
                                        return
                                    event.preventDefault()
                                    toggle(name)
                                }}
                            >
                                <title>{`${name} (${abbr})`}</title>
                            </path>
                        </svg>
                    )
                })}

                {borders.map(({ key, shape, path, states }) => (
                    <svg
                        key={key}
                        viewBox={viewBoxFor(shape)}
                        preserveAspectRatio="none"
                        className={cn(
                            styles.state,
                            styles.borderFrame,
                            states.length === 1 &&
                                isRaised(states[0]) &&
                                styles.borderHidden
                        )}
                        style={placement(shape)}
                        aria-hidden
                    >
                        <path d={path} className={styles.border} />
                    </svg>
                ))}

                {showLabels && (
                    <StateLabels
                        shapes={shapes}
                        canvas={layoutCanvas}
                        selected={selected}
                        skip={callouts}
                        pinned={pinLeft}
                    />
                )}

                {callouts.length > 0 && (
                    <StateCallouts
                        shapes={shapes}
                        abbrs={callouts}
                        mapWidth={canvas.width}
                        canvas={layoutCanvas}
                        selected={selected}
                        hovered={hovered}
                        onHover={setHovered}
                        onToggle={toggle}
                    />
                )}
            </div>

            {!onReadoutChange && (
                <Readout
                    selected={selected}
                    hovered={hovered}
                    describe={describe}
                    totalMemberCount={totalMemberCount}
                />
            )}
        </div>
    )
}
