import styles from './Dashboard.module.css'
import { cn } from '@/util'
import type { ReactNode } from 'react'

interface DashboardProps {
    /** Small red label above the value, e.g. "Raised This Month". */
    kicker: ReactNode
    /** The headline number, e.g. the total raised. */
    value: ReactNode
    /** Controls on the right of the header, e.g. the date range picker. */
    controls?: ReactNode
    /** The dashboard's content, usually a `DashboardGrid` of tiles. */
    children?: ReactNode
    className?: string
}

/**
 * The frosted card that holds a panel's dashboard: a header with a headline
 * value and controls, then the tiles. On narrow screens the controls drop below
 * the value and stretch to the full width.
 */
export function Dashboard({
    kicker,
    value,
    controls,
    children,
    className,
}: DashboardProps) {
    return (
        <div className={cn(styles.dashboard, className)}>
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
