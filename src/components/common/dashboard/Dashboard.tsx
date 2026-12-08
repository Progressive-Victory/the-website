import styles from './Dashboard.module.css'
import {
    DASHBOARD_TILE_SIZES,
    toBands,
    type DashboardTileSize,
} from './dashboard.helpers'
import { cn } from '@/util'
import type { CSSProperties, ReactNode } from 'react'

interface DashboardPinnedProps {
    /** Small red label above the value, e.g. "Raised This Month". */
    kicker: ReactNode
    /** The headline number, e.g. the total raised. */
    value: ReactNode
    /** Controls on the right of the header, e.g. the date range picker. */
    controls?: ReactNode
    /** What's pinned under the header, usually a nested `Dashboard` of tiles. */
    children?: ReactNode
    className?: string
}

/**
 * The highlighted area pinned at the top of a dashboard: a frosted card with a
 * headline value and controls, then its own tiles. Put it in a full-width
 * tile. On narrow screens the controls drop below the value and stretch.
 */
export function DashboardPinned({
    kicker,
    value,
    controls,
    children,
    className,
}: DashboardPinnedProps) {
    return (
        <div className={cn(styles.pinned, className)}>
            <div className={styles.topRow}>
                <div className={styles.summary}>
                    <div className={styles.kicker}>{kicker}</div>
                    <div className={styles.value}>{value}</div>
                </div>
                {controls != null && (
                    <div className={styles.controls}>{controls}</div>
                )}
            </div>
            {children}
        </div>
    )
}

interface DashboardProps {
    children: ReactNode
    className?: string
    /** Columns when there's room; the grid drops to 2 on narrow screens. */
    columns?: number
}

/**
 * A grid of dashboard tiles, packed in order like an iPadOS home screen:
 * each tile fills the first space big enough for it.
 */
export function Dashboard({
    children,
    className,
    columns = 4,
}: DashboardProps) {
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

interface DashboardTileProps {
    size: DashboardTileSize
    children: ReactNode
    className?: string
}

/** One tile in a `Dashboard`; its content stretches to fill it. */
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
