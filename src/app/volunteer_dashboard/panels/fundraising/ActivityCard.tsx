import { LoadError } from './LoadError'
import styles from './page.module.css'
import buttonStyles from '@/components/common/buttons/Button.module.css'
import { List, NavigationRow } from '@/components/common/list'
import { cn } from '@/util'
import { useId, type ReactNode } from 'react'
import type { IconType } from 'react-icons'

interface ActivityCardProps {
    title: string
    icon: IconType
    /** Number of skeleton rows to show while loading. */
    rowCount: number
    loading: boolean
    error: string | null
    onRetry: () => void
    isEmpty: boolean
    emptyMessage: string
    /** Rows shown once loaded. */
    children: ReactNode
    /** Always shown last, e.g. a "View all" row. */
    footer?: ReactNode
}

/**
 * The fundraising panel's small list cards (Recent Contributions, Top Forms):
 * a header band with an icon and title, then rows with loading, error and
 * empty states.
 */
export function ActivityCard({
    title,
    icon: Icon,
    rowCount,
    loading,
    error,
    onRetry,
    isEmpty,
    emptyMessage,
    children,
    footer,
}: ActivityCardProps) {
    const titleId = useId()

    return (
        <section className={styles.activityCard} aria-labelledby={titleId}>
            <header className={styles.activityCardHeader}>
                <span className={styles.activityTileIcon} aria-hidden="true">
                    <Icon size={17} />
                </span>
                <h3 id={titleId} className={styles.activityCardTitle}>
                    {title}
                </h3>
            </header>
            <List
                collapsible={false}
                loading={loading}
                className={styles.activityList}
            >
                {loading &&
                    Array.from({ length: rowCount }, (_, index) => (
                        <NavigationRow key={index} label="" />
                    ))}
                {!loading && error && (
                    <LoadError message={error} onRetry={onRetry} />
                )}
                {!loading && !error && isEmpty && (
                    <p className={styles.recentEmpty}>{emptyMessage}</p>
                )}
                {!loading && children}
                {footer}
            </List>
        </section>
    )
}

/**
 * The "View all …" row at the bottom of an activity card. Without `href` it
 * renders as a button that does nothing yet.
 */
export function ViewAllRow({ label, href }: { label: string; href?: string }) {
    return (
        <NavigationRow
            href={href}
            className={cn(styles.viewAllRow, styles.viewAllRowCompact)}
            label={
                <span className={styles.viewAllRowLabel}>
                    {label}
                    <span
                        className={cn(
                            buttonStyles.navAffordance,
                            styles.viewAllRowChevron
                        )}
                        aria-hidden="true"
                    />
                </span>
            }
        />
    )
}
