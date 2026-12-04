import styles from './DashboardPlaceholder.module.css'
import widgetStyles from './DashboardWidget.module.css'
import { cn } from '@/util'
import type { ReactNode } from 'react'

interface DashboardPlaceholderProps {
    /** Bold label in the middle, e.g. the slot's size or "Add widget". */
    label?: ReactNode
    /** Smaller text under the label. */
    detail?: ReactNode
    className?: string
}

/**
 * An empty dashboard slot: a blank card with the widget card's look, meant to
 * sit in a `DashboardTile` and fill it. Content-height tiles (which have no
 * content to size them) get one widget's height.
 */
export function DashboardPlaceholder({
    label,
    detail,
    className,
}: DashboardPlaceholderProps) {
    return (
        <div className={cn(widgetStyles.card, styles.placeholder, className)}>
            {label != null && <span className={styles.label}>{label}</span>}
            {detail != null && <span>{detail}</span>}
        </div>
    )
}
