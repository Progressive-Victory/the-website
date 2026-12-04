'use client'

import styles from './DualAxisBarLineChart.module.css'
import { formatHour, pickLabel } from './chartLabel.helpers'
import {
    getColumnCenter,
    niceScale,
    roundRect,
    type PlotGeometry,
} from './chartMath.helpers'
import skeleton from '@/components/common/Skeleton.module.css'
import { cn } from '@/util'
import {
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react'

export type ChartGranularity =
    'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'

export interface ChartPoint {
    key: string
    anchor?: Date
    start?: Date
    end?: Date
    granularity?: ChartGranularity
    label?: string
    fullLabel: string
    primaryBarValue: number
    secondaryBarValue: number
    lineValue: number
    // The period's data failed to load, so its values are placeholders.
    unavailable?: boolean
}

interface DualAxisBarLineChartSeriesLabels {
    primaryBar: string
    secondaryBar: string
    line: string
}

interface DualAxisBarLineChartValueFormatters {
    primaryBar?: (value: number) => string
    secondaryBar?: (value: number) => string
    line?: (value: number) => string
}

interface DualAxisBarLineChartAxisFormatters {
    left?: (value: number, step: number) => string
    right?: (value: number, step: number) => string
}

interface DualAxisBarLineChartColors {
    primaryBar: string
    secondaryBar: string
    line: string
    lineFill: string
    linePointFill: string
    linePointStroke: string
}

interface DualAxisBarLineTableConfig {
    caption: string
    periodHeader: string
    primaryBarHeader: string
    secondaryBarHeader: string
    lineHeader: string
}

type ChartBarDisplayMode = 'grouped' | 'stacked'

interface ChartProps {
    title?: string
    hint?: string
    points: ChartPoint[]
    smoothLine?: boolean
    showAreaFill?: boolean
    showLine?: boolean
    barDisplayMode?: ChartBarDisplayMode
    headerRight?: ReactNode
    seriesLabels?: Partial<DualAxisBarLineChartSeriesLabels>
    valueFormatters?: DualAxisBarLineChartValueFormatters
    axisFormatters?: DualAxisBarLineChartAxisFormatters
    colors?: Partial<DualAxisBarLineChartColors>
    ariaLabel?: string
    chartAriaLabel?: string
    tableConfig?: Partial<DualAxisBarLineTableConfig>
    onRangeSelect?: (range: { start: Date; end: Date }) => void
    cornerTopRight?: ReactNode
    /** Shows a skeleton in place of the plot while data is loading. */
    loading?: boolean
    /**
     * Fill the parent's height: the plot grows into the space left after the
     * header and legend instead of using its fixed height.
     */
    fill?: boolean
}

const DEFAULT_COLORS: DualAxisBarLineChartColors = {
    primaryBar: '#6d95d1',
    secondaryBar: '#7fb800',
    line: '#6b44c5',
    lineFill: 'rgba(107, 68, 197, 0.10)',
    linePointFill: '#8b6ad9',
    linePointStroke: '#5a35bc',
}

const COLOR_GRID = 'rgba(15, 23, 42, 0.10)'
const COLOR_AXIS_TEXT = 'rgba(15, 23, 42, 0.48)'
const COLOR_X_LABEL = 'rgba(15, 23, 42, 0.6)'
const COLOR_YEAR_DIVIDER = 'rgba(15, 23, 42, 0.32)'
const COLOR_YEAR_LABEL_BG = 'rgba(15, 23, 42, 0.06)'
const COLOR_YEAR_LABEL = 'rgba(15, 23, 42, 0.55)'
const COLOR_HOVER_BAND = 'rgba(107, 68, 197, 0.08)'
const COLOR_SKELETON = 'rgba(15, 23, 42, 0.08)'
const SKELETON_GRID_ROWS = 5
const COLOR_UNAVAILABLE_BAND = 'rgba(239, 68, 68, 0.1)'
const COLOR_DRAG_BAND = 'rgba(14, 165, 233, 0.16)'
const COLOR_DRAG_BAND_EDGE = 'rgba(2, 132, 199, 0.6)'

const PADDING_LEFT = 56
const PADDING_RIGHT = 52
const PADDING_TOP = 12
const PADDING_BOTTOM = 26
const BAR_GAP = 2
const BAR_MAX_WIDTH = 18
const BAR_MIN_WIDTH = 2
const GROUP_GAP_RATIO = 0.28

function formatCount(value: number): string {
    if (!Number.isFinite(value)) return '—'
    return value.toLocaleString('en-US')
}

function formatCountAxis(value: number): string {
    if (!Number.isFinite(value)) return ''
    const rounded = Math.round(value)
    if (rounded >= 1_000_000) {
        return `${(rounded / 1_000_000).toLocaleString('en-US', {
            maximumFractionDigits: 1,
        })}M`
    }
    if (rounded >= 10_000) {
        return `${Math.round(rounded / 1000).toLocaleString('en-US')}k`
    }
    return rounded.toLocaleString('en-US')
}

// A month of days, each with a one-time and a recurring bar, as percents of
// the plot height. Fixed so the placeholder doesn't jump between renders.
const SKELETON_DAYS = Array.from({ length: 30 }, (_, day) => ({
    oneTime: 14 + ((day * 37) % 23),
    recurring: 30 + ((day * 53) % 41),
}))

// The bar shapes as an SVG mask, so the whole plot is one skeleton element
// with one continuous shimmer, cut into bars.
const SKELETON_BAR_MASK = (() => {
    const bars = SKELETON_DAYS.flatMap(({ oneTime, recurring }, day) => [
        `<rect x="${day * 10 + 1.5}" y="${100 - oneTime}" width="3" height="${oneTime}"/>`,
        `<rect x="${day * 10 + 5.5}" y="${100 - recurring}" width="3" height="${recurring}"/>`,
    ]).join('')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" preserveAspectRatio="none">${bars}</svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
})()

function ChartSkeleton({ geometry }: { geometry: PlotGeometry }) {
    return (
        <div
            className={cn(skeleton.bar, styles.skeleton)}
            style={{
                left: geometry.plotLeft,
                top: geometry.plotTop,
                width: geometry.plotWidth,
                height: geometry.plotHeight,
                maskImage: SKELETON_BAR_MASK,
                WebkitMaskImage: SKELETON_BAR_MASK,
            }}
            aria-hidden="true"
        />
    )
}

export function Chart({
    title = 'Chart',
    hint,
    points,
    smoothLine = true,
    showAreaFill = true,
    showLine = true,
    barDisplayMode = 'grouped',
    headerRight,
    seriesLabels,
    valueFormatters,
    axisFormatters,
    colors,
    ariaLabel,
    chartAriaLabel,
    tableConfig,
    onRangeSelect,
    cornerTopRight,
    loading = false,
    fill = false,
}: ChartProps) {
    const resolveLabels = () => ({
        primaryBar: seriesLabels?.primaryBar ?? 'Primary Series',
        secondaryBar: seriesLabels?.secondaryBar ?? 'Secondary Series',
        line: seriesLabels?.line ?? 'Line Series',
    })
    const labels: DualAxisBarLineChartSeriesLabels = resolveLabels()

    const palette = useMemo<DualAxisBarLineChartColors>(
        () => ({
            ...DEFAULT_COLORS,
            ...colors,
        }),
        [colors]
    )

    const resolveFormatters = () => ({
        tooltipFormatPrimary: valueFormatters?.primaryBar ?? formatCount,
        tooltipFormatSecondary: valueFormatters?.secondaryBar ?? formatCount,
        tooltipFormatLine: valueFormatters?.line ?? formatCount,
        leftAxisFormatter: axisFormatters?.left ?? formatCountAxis,
        rightAxisFormatter: axisFormatters?.right ?? formatCountAxis,
    })
    const {
        tooltipFormatPrimary,
        tooltipFormatSecondary,
        tooltipFormatLine,
        leftAxisFormatter,
        rightAxisFormatter,
    } = resolveFormatters()

    const resolveTable = () => ({
        caption: tableConfig?.caption ?? `${title} by period`,
        periodHeader: tableConfig?.periodHeader ?? 'Period',
        primaryBarHeader: tableConfig?.primaryBarHeader ?? labels.primaryBar,
        secondaryBarHeader:
            tableConfig?.secondaryBarHeader ?? labels.secondaryBar,
        lineHeader: tableConfig?.lineHeader ?? labels.line,
    })
    const table: DualAxisBarLineTableConfig = resolveTable()
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const wrapRef = useRef<HTMLDivElement | null>(null)
    const tooltipRef = useRef<HTMLDivElement | null>(null)
    const [size, setSize] = useState({ width: 0, height: 0 })
    const [hoverIdx, setHoverIdx] = useState<number | null>(null)
    const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(
        null
    )
    const [tooltipPos, setTooltipPos] = useState<{
        x: number
        y: number
    } | null>(null)
    const [tooltipSide, setTooltipSide] = useState<'left' | 'right'>('left')
    const [dragStartIdx, setDragStartIdx] = useState<number | null>(null)
    const [dragCurrentIdx, setDragCurrentIdx] = useState<number | null>(null)
    const [dragPointerId, setDragPointerId] = useState<number | null>(null)

    useEffect(() => {
        const node = wrapRef.current
        if (!node) return

        const update = () => {
            const rect = node.getBoundingClientRect()
            setSize((prev) => {
                if (
                    Math.abs(prev.width - rect.width) < 0.5 &&
                    Math.abs(prev.height - rect.height) < 0.5
                ) {
                    return prev
                }
                return { width: rect.width, height: rect.height }
            })
        }

        update()

        let observer: ResizeObserver | null = null
        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(update)
            observer.observe(node)
        }
        window.addEventListener('resize', update)
        return () => {
            observer?.disconnect()
            window.removeEventListener('resize', update)
        }
    }, [])

    useLayoutEffect(() => {
        if (hoverIdx == null || !hoverPos) {
            setTooltipPos(null)
            return
        }

        const wrapNode = wrapRef.current
        const tooltipNode = tooltipRef.current
        if (!wrapNode || !tooltipNode) return

        const padding = 8
        const wrapRect = wrapNode.getBoundingClientRect()
        const tooltipRect = tooltipNode.getBoundingClientRect()

        const leftSpace = hoverPos.x - padding
        const rightSpace = wrapRect.width - hoverPos.x - padding
        const shouldFlipRight =
            leftSpace < tooltipRect.width + 12 && rightSpace > leftSpace

        const side: 'left' | 'right' = shouldFlipRight ? 'right' : 'left'
        const x =
            side === 'right'
                ? Math.min(
                      hoverPos.x + 12,
                      wrapRect.width - tooltipRect.width - padding
                  )
                : Math.max(hoverPos.x - 12, tooltipRect.width + padding)
        const y = Math.min(
            Math.max(hoverPos.y, padding),
            wrapRect.height - tooltipRect.height - padding
        )

        setTooltipPos((prev) => {
            if (
                prev &&
                Math.abs(prev.x - x) < 0.5 &&
                Math.abs(prev.y - y) < 0.5
            ) {
                setTooltipSide((prevSide) =>
                    prevSide === side ? prevSide : side
                )
                return prev
            }
            setTooltipSide(side)
            return { x, y }
        })
    }, [hoverIdx, hoverPos, size])

    const barScale = useMemo(() => {
        const max = Math.max(
            ...points.map((p) =>
                barDisplayMode === 'stacked'
                    ? p.primaryBarValue + p.secondaryBarValue
                    : Math.max(p.primaryBarValue, p.secondaryBarValue)
            ),
            0
        )
        return niceScale(Math.max(max, 5), 6, false)
    }, [points, barDisplayMode])

    const lineScale = useMemo(() => {
        const max = Math.max(...points.map((p) => p.lineValue), 0)
        return niceScale(Math.max(max, 5), 6, true)
    }, [points])

    const geometry = useMemo<PlotGeometry>(() => {
        const width = size.width
        const height = size.height
        const plotLeft = PADDING_LEFT
        const plotRight = width - PADDING_RIGHT
        const plotTop = PADDING_TOP
        const plotBottom = height - PADDING_BOTTOM
        const plotWidth = Math.max(0, plotRight - plotLeft)
        const plotHeight = Math.max(0, plotBottom - plotTop)
        const columnWidth = plotWidth / Math.max(points.length, 1)
        return {
            width,
            height,
            plotLeft,
            plotRight,
            plotTop,
            plotBottom,
            plotWidth,
            plotHeight,
            columnWidth,
        }
    }, [size, points.length])

    const yearDividers = useMemo(() => {
        const out: { idx: number; year: number }[] = []
        for (let i = 1; i < points.length; i += 1) {
            const prev = points[i - 1].anchor
            const curr = points[i].anchor
            if (!prev || !curr) continue
            const prevY = prev.getFullYear()
            const currY = curr.getFullYear()
            if (prevY !== currY) out.push({ idx: i, year: currY })
        }
        return out
    }, [points])

    const spansYears = useMemo(() => {
        if (points.length < 2) return false
        const first = points[0].anchor
        const last = points[points.length - 1].anchor
        if (!first || !last) return false
        return first.getFullYear() !== last.getFullYear()
    }, [points])

    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        const { width, height } = size
        if (width <= 0 || height <= 0) return

        const dpr = Math.min(window.devicePixelRatio || 1, 3)
        canvas.width = Math.round(width * dpr)
        canvas.height = Math.round(height * dpr)
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`

        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, width, height)

        const g = geometry
        if (g.plotWidth <= 0 || g.plotHeight <= 0) return

        const fontFamily =
            getComputedStyle(canvas).fontFamily ||
            'system-ui, -apple-system, sans-serif'

        const drawAxes = () => {
            ctx.lineWidth = 1
            ctx.strokeStyle = COLOR_GRID
            ctx.fillStyle = COLOR_AXIS_TEXT
            ctx.font = `700 10px ${fontFamily}`
            ctx.textBaseline = 'middle'

            const barTicks = barScale.ticks
            for (const tick of barTicks) {
                const y =
                    Math.round(
                        g.plotBottom - (tick / barScale.max) * g.plotHeight
                    ) + 0.5
                ctx.beginPath()
                ctx.moveTo(g.plotLeft, y)
                ctx.lineTo(g.plotRight, y)
                ctx.stroke()

                ctx.textAlign = 'right'
                ctx.fillText(
                    leftAxisFormatter(tick, barScale.step),
                    g.plotLeft - 8,
                    y
                )
            }

            if (showLine) {
                for (const tick of barTicks) {
                    const ratio = tick / barScale.max
                    const y =
                        Math.round(g.plotBottom - ratio * g.plotHeight) + 0.5
                    const lineValue = ratio * lineScale.max
                    ctx.textAlign = 'left'
                    ctx.fillText(
                        rightAxisFormatter(lineValue, lineScale.step),
                        g.plotRight + 8,
                        y
                    )
                }
            }
        }

        // Grid lines plus placeholder pills where the axis values go, since the
        // real values aren't known until the data arrives.
        const drawSkeletonAxes = () => {
            ctx.lineWidth = 1
            ctx.strokeStyle = COLOR_GRID
            ctx.fillStyle = COLOR_SKELETON
            for (let i = 0; i <= SKELETON_GRID_ROWS; i += 1) {
                const y =
                    Math.round(
                        g.plotBottom - (i / SKELETON_GRID_ROWS) * g.plotHeight
                    ) + 0.5
                ctx.beginPath()
                ctx.moveTo(g.plotLeft, y)
                ctx.lineTo(g.plotRight, y)
                ctx.stroke()

                roundRect(ctx, g.plotLeft - 38, y - 4, 30, 8, 4)
                ctx.fill()
                if (showLine) {
                    roundRect(ctx, g.plotRight + 8, y - 4, 22, 8, 4)
                    ctx.fill()
                }
            }
        }

        const drawYearDividers = () => {
            ctx.save()
            ctx.setLineDash([3, 3])
            ctx.strokeStyle = COLOR_YEAR_DIVIDER
            ctx.lineWidth = 1
            yearDividers.forEach((d) => {
                const x =
                    Math.round(
                        g.plotLeft + (d.idx / points.length) * g.plotWidth
                    ) + 0.5
                ctx.beginPath()
                ctx.moveTo(x, g.plotTop)
                ctx.lineTo(x, g.plotBottom)
                ctx.stroke()
            })
            ctx.restore()

            ctx.font = `700 9px ${fontFamily}`
            yearDividers.forEach((d) => {
                const x = g.plotLeft + (d.idx / points.length) * g.plotWidth
                const label = String(d.year)
                const padX = 4
                const padY = 2
                const metrics = ctx.measureText(label)
                const w = metrics.width + padX * 2
                const h = 12
                const bx = Math.round(x + 4)
                const by = g.plotTop + 4
                ctx.fillStyle = COLOR_YEAR_LABEL_BG
                roundRect(ctx, bx, by, w, h, 3)
                ctx.fill()
                ctx.fillStyle = COLOR_YEAR_LABEL
                ctx.textAlign = 'left'
                ctx.textBaseline = 'middle'
                ctx.fillText(label, bx + padX, by + h / 2 + padY * 0)
            })
        }

        const drawBands = () => {
            ctx.fillStyle = COLOR_UNAVAILABLE_BAND
            for (let i = 0; i < points.length; i += 1) {
                if (!points[i].unavailable) continue
                const cx = getColumnCenter(g, i, points.length)
                ctx.fillRect(
                    cx - g.columnWidth / 2,
                    g.plotTop,
                    g.columnWidth,
                    g.plotHeight
                )
            }

            if (hoverIdx != null && hoverIdx >= 0 && hoverIdx < points.length) {
                const cx = getColumnCenter(g, hoverIdx, points.length)
                const bandW = g.columnWidth
                ctx.fillStyle = COLOR_HOVER_BAND
                ctx.fillRect(cx - bandW / 2, g.plotTop, bandW, g.plotHeight)
            }

            if (
                dragStartIdx != null &&
                dragCurrentIdx != null &&
                dragStartIdx >= 0 &&
                dragCurrentIdx >= 0 &&
                dragStartIdx < points.length &&
                dragCurrentIdx < points.length
            ) {
                const rangeStart = Math.min(dragStartIdx, dragCurrentIdx)
                const rangeEnd = Math.max(dragStartIdx, dragCurrentIdx)
                const startCenter = getColumnCenter(
                    g,
                    rangeStart,
                    points.length
                )
                const endCenter = getColumnCenter(g, rangeEnd, points.length)
                const left = startCenter - g.columnWidth / 2
                const right = endCenter + g.columnWidth / 2

                ctx.fillStyle = COLOR_DRAG_BAND
                ctx.fillRect(left, g.plotTop, right - left, g.plotHeight)

                ctx.strokeStyle = COLOR_DRAG_BAND_EDGE
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(Math.round(left) + 0.5, g.plotTop)
                ctx.lineTo(Math.round(left) + 0.5, g.plotBottom)
                ctx.moveTo(Math.round(right) + 0.5, g.plotTop)
                ctx.lineTo(Math.round(right) + 0.5, g.plotBottom)
                ctx.stroke()
            }
        }

        const drawBars = () => {
            const groupAvailable = Math.max(
                0,
                g.columnWidth * (1 - GROUP_GAP_RATIO)
            )
            const barWidth = Math.max(
                BAR_MIN_WIDTH,
                Math.min(BAR_MAX_WIDTH, (groupAvailable - BAR_GAP) / 2)
            )
            const stackedBarWidth = Math.max(
                BAR_MIN_WIDTH,
                Math.min(BAR_MAX_WIDTH * 2 + BAR_GAP, groupAvailable)
            )

            for (let i = 0; i < points.length; i += 1) {
                const p = points[i]
                const cx = getColumnCenter(g, i, points.length)
                const primaryRatio =
                    barScale.max > 0 ? p.primaryBarValue / barScale.max : 0
                const secondaryRatio =
                    barScale.max > 0 ? p.secondaryBarValue / barScale.max : 0
                const primaryHeight = Math.max(
                    p.primaryBarValue > 0 ? 2 : 0,
                    primaryRatio * g.plotHeight
                )
                const secondaryHeight = Math.max(
                    p.secondaryBarValue > 0 ? 2 : 0,
                    secondaryRatio * g.plotHeight
                )

                const baseY = g.plotBottom

                if (barDisplayMode === 'stacked') {
                    const stackedX = cx - stackedBarWidth / 2
                    const stackedHeight = secondaryHeight + primaryHeight

                    if (stackedHeight > 0) {
                        const stackedY = baseY - stackedHeight
                        const stackedRadius = Math.min(4, stackedBarWidth / 2)

                        ctx.save()
                        roundRect(
                            ctx,
                            stackedX,
                            stackedY,
                            stackedBarWidth,
                            stackedHeight,
                            stackedRadius,
                            true
                        )
                        ctx.clip()

                        if (secondaryHeight > 0) {
                            ctx.fillStyle = palette.secondaryBar
                            ctx.fillRect(
                                stackedX,
                                baseY - secondaryHeight,
                                stackedBarWidth,
                                secondaryHeight
                            )
                        }

                        if (primaryHeight > 0) {
                            ctx.fillStyle = palette.primaryBar
                            ctx.fillRect(
                                stackedX,
                                baseY - stackedHeight,
                                stackedBarWidth,
                                primaryHeight
                            )
                        }

                        ctx.restore()
                    }
                } else {
                    const primaryX = cx - barWidth - BAR_GAP / 2
                    const secondaryX = cx + BAR_GAP / 2

                    ctx.fillStyle = palette.primaryBar
                    roundRect(
                        ctx,
                        primaryX,
                        baseY - primaryHeight,
                        barWidth,
                        primaryHeight,
                        Math.min(3, barWidth / 2),
                        true
                    )
                    ctx.fill()

                    ctx.fillStyle = palette.secondaryBar
                    roundRect(
                        ctx,
                        secondaryX,
                        baseY - secondaryHeight,
                        barWidth,
                        secondaryHeight,
                        Math.min(3, barWidth / 2),
                        true
                    )
                    ctx.fill()
                }
            }
        }

        const drawLine = () => {
            if (showLine && points.length > 0 && lineScale.max > 0) {
                const linePts = points.map((p, i) => {
                    const ratio = p.lineValue / lineScale.max
                    return {
                        x: getColumnCenter(g, i, points.length),
                        y: g.plotBottom - ratio * g.plotHeight,
                    }
                })

                if (showAreaFill) {
                    ctx.beginPath()
                    ctx.moveTo(linePts[0].x, g.plotBottom)
                    ctx.lineTo(linePts[0].x, linePts[0].y)
                    for (let i = 1; i < linePts.length; i += 1) {
                        const prev = linePts[i - 1]
                        const curr = linePts[i]
                        if (smoothLine) {
                            const mx = (prev.x + curr.x) / 2
                            ctx.bezierCurveTo(
                                mx,
                                prev.y,
                                mx,
                                curr.y,
                                curr.x,
                                curr.y
                            )
                        } else {
                            ctx.lineTo(curr.x, curr.y)
                        }
                    }
                    ctx.lineTo(linePts[linePts.length - 1].x, g.plotBottom)
                    ctx.closePath()
                    ctx.fillStyle = palette.lineFill
                    ctx.fill()
                }

                ctx.beginPath()
                ctx.moveTo(linePts[0].x, linePts[0].y)
                for (let i = 1; i < linePts.length; i += 1) {
                    const prev = linePts[i - 1]
                    const curr = linePts[i]
                    if (smoothLine) {
                        const mx = (prev.x + curr.x) / 2
                        ctx.bezierCurveTo(
                            mx,
                            prev.y,
                            mx,
                            curr.y,
                            curr.x,
                            curr.y
                        )
                    } else {
                        ctx.lineTo(curr.x, curr.y)
                    }
                }
                ctx.strokeStyle = palette.line
                ctx.lineWidth = 2.4
                ctx.lineCap = 'round'
                ctx.lineJoin = 'round'
                ctx.stroke()

                for (let i = 0; i < linePts.length; i += 1) {
                    if (points[i].unavailable) continue
                    const pt = linePts[i]
                    const r = i === hoverIdx ? 4.5 : 3.2
                    ctx.beginPath()
                    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2)
                    ctx.fillStyle = palette.linePointFill
                    ctx.fill()
                    ctx.lineWidth = 1
                    ctx.strokeStyle = palette.linePointStroke
                    ctx.stroke()
                }
            }
        }

        const getPointLabel = (
            p: ChartPoint,
            i: number,
            isEnd: boolean,
            stride: number
        ) => {
            let label: string
            if (p.anchor && p.granularity) {
                const date = p.anchor
                label = pickLabel(
                    p.granularity,
                    date,
                    spansYears,
                    g.columnWidth,
                    i,
                    stride,
                    points.length
                )
                if (!label && isEnd) {
                    if (p.granularity === 'year')
                        label = date.toLocaleDateString('en-US', {
                            year: 'numeric',
                        })
                    else if (p.granularity === 'month')
                        label = date.toLocaleDateString('en-US', {
                            month: 'short',
                        })
                    else if (p.granularity === 'quarter')
                        label = `Q${Math.floor(date.getMonth() / 3) + 1}`
                    else if (p.granularity === 'hour') label = formatHour(date)
                    else
                        label = date.toLocaleDateString('en-US', {
                            month: 'numeric',
                            day: 'numeric',
                        })
                }
            } else {
                label = isEnd || i % stride === 0 ? (p.label ?? '') : ''
            }
            return label
        }

        const buildLabelCandidates = () => {
            const stride = Math.max(
                1,
                Math.ceil(32 / Math.max(g.columnWidth, 1))
            )
            const labelCandidates: {
                idx: number
                text: string
                x: number
                align: CanvasTextAlign
                left: number
                right: number
            }[] = []

            for (let i = 0; i < points.length; i += 1) {
                const p = points[i]
                const cx = getColumnCenter(g, i, points.length)
                const isEnd = i === 0 || i === points.length - 1
                const label = getPointLabel(p, i, isEnd, stride)
                if (!label) continue

                let align: CanvasTextAlign = 'center'
                if (i === 0) align = 'left'
                else if (i === points.length - 1) align = 'right'

                let lx = cx
                if (i === 0) lx = Math.max(cx - g.columnWidth / 2, g.plotLeft)
                else if (i === points.length - 1)
                    lx = Math.min(cx + g.columnWidth / 2, g.plotRight)

                const width = ctx.measureText(label).width
                let left = lx - width / 2
                let right = lx + width / 2
                if (align === 'left') {
                    left = lx
                    right = lx + width
                } else if (align === 'right') {
                    left = lx - width
                    right = lx
                }

                labelCandidates.push({
                    idx: i,
                    text: label,
                    x: lx,
                    align,
                    left,
                    right,
                })
            }

            return labelCandidates
        }

        const drawXLabels = () => {
            ctx.font = `760 10px ${fontFamily}`
            ctx.fillStyle = COLOR_X_LABEL
            ctx.textBaseline = 'top'
            const labelCandidates = buildLabelCandidates()

            const placedRanges: { left: number; right: number }[] = []
            const placementPadding = 6

            const placeLabel = (
                candidate: (typeof labelCandidates)[number],
                force = false
            ) => {
                const candidateLeft = candidate.left - placementPadding
                const candidateRight = candidate.right + placementPadding
                const overlaps = placedRanges.some(
                    (range) =>
                        candidateLeft <= range.right &&
                        candidateRight >= range.left
                )

                if (overlaps && !force) return

                ctx.textAlign = candidate.align
                ctx.fillText(candidate.text, candidate.x, g.plotBottom + 6)
                placedRanges.push({
                    left: candidateLeft,
                    right: candidateRight,
                })
            }

            const firstIdx = 0
            const lastIdx = points.length - 1
            const firstCandidate = labelCandidates.find(
                (c) => c.idx === firstIdx
            )
            const lastCandidate = labelCandidates.find((c) => c.idx === lastIdx)

            if (firstCandidate) placeLabel(firstCandidate, true)
            if (lastCandidate && lastCandidate !== firstCandidate)
                placeLabel(lastCandidate, true)

            for (const candidate of labelCandidates) {
                if (candidate.idx === firstIdx || candidate.idx === lastIdx)
                    continue
                placeLabel(candidate)
            }
        }

        if (loading) {
            drawSkeletonAxes()
            drawXLabels()
            return
        }

        drawAxes()
        drawYearDividers()
        drawBands()
        drawBars()
        drawLine()
        drawXLabels()
    }, [
        loading,
        size,
        geometry,
        points,
        barScale,
        lineScale,
        yearDividers,
        spansYears,
        hoverIdx,
        dragStartIdx,
        dragCurrentIdx,
        smoothLine,
        showAreaFill,
        showLine,
        leftAxisFormatter,
        rightAxisFormatter,
        palette,
        barDisplayMode,
    ])

    function getIndexAtX(x: number) {
        const g = geometry
        const ratio = (x - g.plotLeft) / g.plotWidth
        return Math.min(
            points.length - 1,
            Math.max(0, Math.floor(ratio * points.length))
        )
    }

    function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
        const canvas = canvasRef.current
        if (!canvas) return
        const rect = canvas.getBoundingClientRect()
        const x = e.clientX - rect.left
        const y = e.clientY - rect.top
        const g = geometry

        if (dragPointerId != null && e.pointerId === dragPointerId) {
            if (
                x >= g.plotLeft &&
                x <= g.plotRight &&
                y >= g.plotTop &&
                y <= g.plotBottom &&
                points.length > 0
            ) {
                setDragCurrentIdx(getIndexAtX(x))
            }
            return
        }

        if (
            x < g.plotLeft ||
            x > g.plotRight ||
            y < g.plotTop ||
            y > g.plotBottom ||
            points.length === 0
        ) {
            if (hoverIdx !== null) setHoverIdx(null)
            return
        }
        const idx = getIndexAtX(x)
        setHoverIdx(idx)
        const cx = getColumnCenter(g, idx, points.length)
        setHoverPos({ x: cx, y })
    }

    function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
        if (!onRangeSelect) return

        const canvas = canvasRef.current
        if (!canvas || points.length === 0) return

        const rect = canvas.getBoundingClientRect()
        const x = e.clientX - rect.left
        const y = e.clientY - rect.top
        const g = geometry

        if (
            x < g.plotLeft ||
            x > g.plotRight ||
            y < g.plotTop ||
            y > g.plotBottom
        ) {
            return
        }

        const idx = getIndexAtX(x)
        setDragStartIdx(idx)
        setDragCurrentIdx(idx)
        setDragPointerId(e.pointerId)
        setHoverIdx(null)
        canvas.setPointerCapture(e.pointerId)
    }

    function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
        const canvas = canvasRef.current
        if (!canvas) return

        if (dragPointerId == null || e.pointerId !== dragPointerId) return

        if (dragStartIdx != null && dragCurrentIdx != null && onRangeSelect) {
            const low = Math.min(dragStartIdx, dragCurrentIdx)
            const high = Math.max(dragStartIdx, dragCurrentIdx)
            const first = points[low]
            const last = points[high]
            const start = first?.start ?? first?.anchor
            const end = last?.end ?? last?.anchor

            if (start && end) {
                onRangeSelect({ start, end })
            }
        }

        if (canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId)
        }
        setDragPointerId(null)
        setDragStartIdx(null)
        setDragCurrentIdx(null)
    }

    function onPointerCancel(e: React.PointerEvent<HTMLCanvasElement>) {
        const canvas = canvasRef.current
        if (!canvas) return
        if (dragPointerId == null || e.pointerId !== dragPointerId) return
        if (canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId)
        }
        setDragPointerId(null)
        setDragStartIdx(null)
        setDragCurrentIdx(null)
    }

    function onPointerLeave() {
        if (dragPointerId != null) return
        setHoverIdx(null)
    }

    const hoverPoint = hoverIdx != null ? points[hoverIdx] : null

    const renderHeader = () => (
        <div className={styles.headerRow}>
            <h2 className={styles.title}>{title}</h2>
            <div className={styles.headerRight}>
                {headerRight ??
                    (hint ? <span className={styles.hint}>{hint}</span> : null)}
            </div>
        </div>
    )

    const renderLegend = () => (
        <div className={styles.legend}>
            <span className={styles.legendItem}>
                <span
                    className={styles.swatch}
                    style={{ background: palette.primaryBar }}
                    aria-hidden="true"
                />
                {labels.primaryBar}
            </span>
            <span className={styles.legendItem}>
                <span
                    className={styles.swatch}
                    style={{ background: palette.secondaryBar }}
                    aria-hidden="true"
                />
                {labels.secondaryBar}
            </span>
            {showLine && (
                <span className={styles.legendItem}>
                    <span
                        className={cn(styles.swatch, styles.lineSwatch)}
                        style={{ background: palette.line }}
                        aria-hidden="true"
                    />
                    {labels.line}
                </span>
            )}
        </div>
    )

    const renderTooltip = () =>
        hoverPoint &&
        hoverPos && (
            <div
                ref={tooltipRef}
                className={cn(
                    styles.tooltip,
                    styles.tooltipVisible,
                    tooltipSide === 'right' && styles.tooltipRight
                )}
                style={{
                    left: `${tooltipPos?.x ?? hoverPos.x}px`,
                    top: `${tooltipPos?.y ?? hoverPos.y}px`,
                }}
                role="tooltip"
            >
                <div className={styles.tooltipLabel}>
                    {hoverPoint.fullLabel}
                </div>
                {hoverPoint.unavailable ? (
                    <div className={styles.tooltipRow}>
                        Couldn&apos;t load this period
                    </div>
                ) : (
                    <>
                        <div className={styles.tooltipRow}>
                            <span
                                className={styles.tooltipDot}
                                style={{ background: palette.primaryBar }}
                                aria-hidden="true"
                            />
                            {labels.primaryBar}:{' '}
                            {tooltipFormatPrimary(hoverPoint.primaryBarValue)}
                        </div>
                        <div className={styles.tooltipRow}>
                            <span
                                className={styles.tooltipDot}
                                style={{ background: palette.secondaryBar }}
                                aria-hidden="true"
                            />
                            {labels.secondaryBar}:{' '}
                            {tooltipFormatSecondary(
                                hoverPoint.secondaryBarValue
                            )}
                        </div>
                        {showLine && (
                            <div className={styles.tooltipRow}>
                                <span
                                    className={styles.tooltipDot}
                                    style={{ background: palette.line }}
                                    aria-hidden="true"
                                />
                                {labels.line}:{' '}
                                {tooltipFormatLine(hoverPoint.lineValue)}
                            </div>
                        )}
                    </>
                )}
            </div>
        )

    const renderCanvasWrap = () => (
        <div
            ref={wrapRef}
            className={styles.canvasWrap}
            aria-busy={loading || undefined}
        >
            {cornerTopRight ? (
                <div className={styles.cornerTopRight}>{cornerTopRight}</div>
            ) : null}

            <canvas
                ref={canvasRef}
                className={cn(styles.canvas, loading && styles.canvasLoading)}
                role="img"
                aria-label={
                    loading
                        ? `Loading ${title}`
                        : (chartAriaLabel ??
                          `${title} across ${points.length} periods`)
                }
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
                onPointerLeave={onPointerLeave}
            />

            {loading ? <ChartSkeleton geometry={geometry} /> : renderTooltip()}
        </div>
    )

    const renderTable = () => (
        <table className={styles.srOnly}>
            <caption>{table.caption}</caption>
            <thead>
                <tr>
                    <th scope="col">{table.periodHeader}</th>
                    <th scope="col">{table.primaryBarHeader}</th>
                    <th scope="col">{table.secondaryBarHeader}</th>
                    <th scope="col">{table.lineHeader}</th>
                </tr>
            </thead>
            <tbody>
                {points.map((p) => (
                    <tr key={p.key}>
                        <th scope="row">{p.fullLabel}</th>
                        {p.unavailable ? (
                            <td colSpan={3}>Unavailable</td>
                        ) : (
                            <>
                                <td>
                                    {tooltipFormatPrimary(p.primaryBarValue)}
                                </td>
                                <td>
                                    {tooltipFormatSecondary(
                                        p.secondaryBarValue
                                    )}
                                </td>
                                <td>{tooltipFormatLine(p.lineValue)}</td>
                            </>
                        )}
                    </tr>
                ))}
            </tbody>
        </table>
    )

    return (
        <section
            className={cn(styles.chart, fill && styles.fill)}
            aria-label={ariaLabel ?? `${title} chart`}
        >
            {renderHeader()}
            {renderLegend()}
            {renderCanvasWrap()}
            {renderTable()}
        </section>
    )
}
