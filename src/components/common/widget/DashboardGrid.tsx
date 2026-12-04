import styles from './DashboardGrid.module.css'
import { cn } from '@/util'
import {
    Children,
    cloneElement,
    Fragment,
    isValidElement,
    type CSSProperties,
    type ReactElement,
    type ReactNode,
} from 'react'

/**
 * Tile sizes in grid cells. One column is a quarter of the grid's width; one
 * row is a quarter of a `large` tile's height (rows are sized from the column
 * width, so tiles keep their proportions at any width).
 *
 * |            | 1 column | 2 columns | 3 columns   | 4 columns (full) |
 * | ---------- | -------- | --------- | ----------- | ---------------- |
 * | 1 row      | small    |           |             |                  |
 * | 2 rows     | tall     | medium    | wide        | full             |
 * | 4 rows     |          | large     | wideLarge   | fullLarge        |
 * | content    | stat     |           |             | fullAuto         |
 * | fixed rem  | widget   |           |             | chart            |
 *
 * Content-height tiles (`stat`, `fullAuto`) are as tall as what's in them.
 * `widget` and `chart` are fixed heights in rem (the fundraising panel's stat
 * widget and chart sizes), so they don't scale with the column width. These tiles never share rows
 * with the column-sized tiles (see `DashboardGrid`), so a column-sized tile is
 * always exactly its size.
 *
 * On narrow screens the grid has 2 columns, and wider tiles shrink to fit.
 */
export const DASHBOARD_TILE_SIZES = {
    /** A single stat widget, short. */
    small: { columns: 1, rows: 1 },
    /** A single stat widget, twice as tall. */
    tall: { columns: 1, rows: 2 },
    /** Two columns, half a large tile's height (e.g. a chart). */
    medium: { columns: 2, rows: 2 },
    /** Two columns, full height (e.g. the member map). */
    large: { columns: 2, rows: 4 },
    /** Three columns, half height. */
    wide: { columns: 3, rows: 2 },
    /** Three columns, full height. */
    wideLarge: { columns: 3, rows: 4 },
    /** The full width, half height (e.g. a full-width chart). */
    full: { columns: 4, rows: 2 },
    /** The full width, full height. */
    fullLarge: { columns: 4, rows: 4 },
    /**
     * One column, as tall as its content (about 5.8rem): the fundraising
     * panel's stat widgets.
     */
    stat: { columns: 1, rows: 'auto' },
    /**
     * The full width, as tall as its content: the fundraising panel's chart
     * (header, legend and its 14rem plot).
     */
    fullAuto: { columns: 4, rows: 'auto' },
    /**
     * One column, exactly as tall as a fundraising stat widget (border,
     * padding, title, value and stats lines), even when empty.
     */
    widget: { columns: 1, rows: 'auto', height: '5.885rem' },
    /**
     * The full width, exactly as tall as the fundraising chart (border,
     * padding, header with the form chip, legend and the 14rem plot).
     */
    chart: { columns: 4, rows: 'auto', height: '19.645rem' },
} as const satisfies Record<
    string,
    { columns: number; rows: number | 'auto'; height?: string }
>

export type DashboardTileSize = keyof typeof DASHBOARD_TILE_SIZES

const isContentHeight = (size: DashboardTileSize | undefined) =>
    size != null && DASHBOARD_TILE_SIZES[size].rows === 'auto'

interface DashboardTileProps {
    size: DashboardTileSize
    children: ReactNode
    className?: string
}

/**
 * Children with fragments (e.g. a helper returning several tiles) unwrapped.
 * Unwrapped children's keys are prefixed with their fragment's, so they stay
 * unique alongside the grid's other children.
 */
function flattenFragments(children: ReactNode, keyPrefix = ''): ReactNode[] {
    return Children.toArray(children).flatMap((child) => {
        if (!isValidElement(child)) return [child]
        const key = `${keyPrefix}${String(child.key)}`
        if (child.type === Fragment)
            return flattenFragments(
                (child as ReactElement<{ children?: ReactNode }>).props
                    .children,
                `${key}/`
            )
        return [keyPrefix ? cloneElement(child, { key }) : child]
    })
}

/**
 * A child's tile size: a `DashboardTile`'s, or a preset widget's that wraps
 * one and takes the same `size` prop (e.g. `FundraisingChartWidget`).
 */
function tileSizeOf(child: ReactNode): DashboardTileSize | undefined {
    if (!isValidElement(child)) return undefined
    const { size } = (child as ReactElement<{ size?: unknown }>).props
    return typeof size === 'string' && size in DASHBOARD_TILE_SIZES
        ? (size as DashboardTileSize)
        : undefined
}

/**
 * Splits tiles, in order, into runs of fixed-size and content-height tiles.
 * Each run gets its own band of rows so the two kinds never share a row:
 * otherwise a short content-height tile could make the grid stretch the
 * fixed-size tiles around it.
 */
function toBands(children: ReactNode) {
    const bands: { contentHeight: boolean; tiles: ReactNode[] }[] = []

    for (const child of flattenFragments(children)) {
        const contentHeight = isContentHeight(tileSizeOf(child))
        const last = bands.at(-1)
        if (last?.contentHeight === contentHeight) last.tiles.push(child)
        else bands.push({ contentHeight, tiles: [child] })
    }

    return bands
}

interface DashboardGridProps {
    children: ReactNode
    className?: string
    /** Columns when there's room; the grid drops to 2 on narrow screens. */
    columns?: number
}

/**
 * A grid of dashboard tiles, packed in order like an iPadOS home screen:
 * each tile fills the first space big enough for it.
 */
export function DashboardGrid({
    children,
    className,
    columns = 4,
}: DashboardGridProps) {
    return (
        <div
            className={cn(styles.container, className)}
            style={{ '--dashboard-columns': columns } as CSSProperties}
        >
            {toBands(children).map(({ contentHeight, tiles }, index) => (
                <div
                    key={index}
                    className={cn(
                        styles.grid,
                        contentHeight && styles.contentHeightBand
                    )}
                >
                    {tiles}
                </div>
            ))}
        </div>
    )
}

/** One tile in a `DashboardGrid`; its content stretches to fill it. */
export function DashboardTile({
    size,
    children,
    className,
}: DashboardTileProps) {
    const preset: { columns: number; rows: number | 'auto'; height?: string } =
        DASHBOARD_TILE_SIZES[size]
    const { columns, rows, height } = preset

    return (
        <div
            className={cn(styles.tile, className)}
            data-size={size}
            style={
                {
                    '--tile-columns': columns,
                    '--tile-rows': rows === 'auto' ? 1 : rows,
                    height,
                } as CSSProperties
            }
        >
            {children}
        </div>
    )
}
