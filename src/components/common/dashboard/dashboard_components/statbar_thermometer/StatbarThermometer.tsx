'use client'

import styles from './StatbarThermometer.module.css'
import skeleton from '@/components/common/Skeleton.module.css'
import { cn } from '@/util'

function defaultValueFormatter(value: number | null | undefined) {
    if (value == null || !Number.isFinite(value)) return '—'
    return `${value}%`
}

export interface StatbarThermometerProps extends React.HTMLAttributes<HTMLDivElement> {
    label: string
    value: number | null | undefined
    fill: string
    valueText?: string
    barBackground?: string
    valueFormatter?: (value: number | null | undefined) => string
    /** Shows a shimmering track and a placeholder value while loading. */
    loading?: boolean
}

export function StatbarThermometer({
    label,
    value,
    fill,
    valueText,
    barBackground,
    valueFormatter = defaultValueFormatter,
    loading = false,
    className,
    ...props
}: StatbarThermometerProps) {
    return (
        <div
            className={cn(styles.container, className)}
            aria-busy={loading || undefined}
            {...props}
        >
            <div className={styles.row}>
                <span>{label}</span>
                {loading ? (
                    <span
                        className={cn(skeleton.bar, styles.valueSkeleton)}
                        aria-label="Loading"
                    />
                ) : (
                    <span>{valueText ?? valueFormatter(value)}</span>
                )}
            </div>
            <div
                className={styles.bar}
                aria-hidden="true"
                style={loading ? undefined : { background: barBackground }}
            >
                {loading ? (
                    <span className={cn(skeleton.bar, styles.trackSkeleton)} />
                ) : (
                    <span
                        className={styles.fill}
                        style={{
                            width: `${Math.max(0, Math.min(100, value ?? 0))}%`,
                            background: fill,
                        }}
                    />
                )}
            </div>
        </div>
    )
}
