import { LoadError } from './LoadError'
import styles from './page.module.css'
import buttonStyles from '@/components/common/buttons/Button.module.css'
import {
    List,
    ListRowLabel,
    ListRowSkeletonBar,
    NavigationRow,
} from '@/components/common/list'
import rowStyles from '@/components/common/list/ListRow.module.css'
import { cn } from '@/util'
import { Children, useId, type ReactNode } from 'react'
import type { IconType } from 'react-icons'
import { FiX } from 'react-icons/fi'

interface ActivityCardProps {
    title: string
    icon: IconType
    /** Rows the card always makes room for, so its height never changes. */
    rowCount: number
    loading: boolean
    error: string | null
    onRetry: () => void
    /** Shown, with `emptyHint`, when loaded with no rows. */
    emptyTitle: string
    emptyHint?: string
    /** Rows shown once loaded (at most `rowCount`). */
    children: ReactNode
    /** Always shown last, e.g. a "View all" row. */
    footer?: ReactNode
    /** Controls at the right end of the header band. */
    headerRight?: ReactNode
}

/** An empty two-line row, as tall as a real one; skeleton bars while loading. */
function PlaceholderRow({ skeleton }: { skeleton: boolean }) {
    const seed = useId()
    return (
        <div
            className={cn(rowStyles.row, !skeleton && styles.activitySpacerRow)}
            aria-hidden="true"
        >
            <ListRowLabel
                label={skeleton ? <ListRowSkeletonBar seed={seed} /> : '\u00a0'}
                sublabel={
                    skeleton ? (
                        <ListRowSkeletonBar seed={`${seed}-sub`} />
                    ) : (
                        '\u00a0'
                    )
                }
            />
        </div>
    )
}

function ActivityState({
    icon: Icon,
    error,
    onRetry,
    emptyTitle,
    emptyHint,
}: Pick<
    ActivityCardProps,
    'icon' | 'error' | 'onRetry' | 'emptyTitle' | 'emptyHint'
>) {
    return (
        <div className={styles.activityState} role="status">
            <span className={styles.activityStateIcon} aria-hidden="true">
                <Icon size={18} />
            </span>
            {error ? (
                <LoadError message={error} onRetry={onRetry} />
            ) : (
                <>
                    <p className={styles.activityStateTitle}>{emptyTitle}</p>
                    {emptyHint && (
                        <p className={styles.activityStateHint}>{emptyHint}</p>
                    )}
                </>
            )}
        </div>
    )
}

/**
 * An activity card's outer card and header band (icon and title), around any
 * body: rows in `ActivityCard`, or something else, like a map.
 */
export function ActivityCardFrame({
    title,
    icon: Icon,
    className,
    headerRight,
    children,
}: {
    title: string
    icon: IconType
    className?: string
    /** Controls at the right end of the header band, e.g. a filter. */
    headerRight?: ReactNode
    children: ReactNode
}) {
    const titleId = useId()

    return (
        <section
            className={cn(styles.activityCard, className)}
            aria-labelledby={titleId}
        >
            <header className={styles.activityCardHeader}>
                <span className={styles.activityTileIcon} aria-hidden="true">
                    <Icon size={17} />
                </span>
                <h3 id={titleId} className={styles.activityCardTitle}>
                    {title}
                </h3>
                {headerRight != null && (
                    <div className={styles.activityCardHeaderRight}>
                        {headerRight}
                    </div>
                )}
            </header>
            {children}
        </section>
    )
}

/**
 * The fundraising panel's small list cards (Recent Contributions, Top Forms):
 * a header band with an icon and title, then a fixed number of row slots and
 * an optional footer. Loading, empty and error states fill the same slots, so
 * the card's height never changes.
 */
export function ActivityCard({
    title,
    icon,
    rowCount,
    loading,
    error,
    onRetry,
    emptyTitle,
    emptyHint,
    children,
    footer,
    headerRight,
}: ActivityCardProps) {
    const shownRows = loading || error ? 0 : Children.count(children)
    const showState = !loading && (Boolean(error) || shownRows === 0)

    return (
        <ActivityCardFrame title={title} icon={icon} headerRight={headerRight}>
            <List
                collapsible={false}
                loading={loading}
                className={styles.activityList}
            >
                <div className={styles.activityRows}>
                    {!loading && !error && children}
                    {Array.from(
                        { length: Math.max(0, rowCount - shownRows) },
                        (_, index) => (
                            <PlaceholderRow key={index} skeleton={loading} />
                        )
                    )}
                    {showState && (
                        <ActivityState
                            icon={icon}
                            error={error}
                            onRetry={onRetry}
                            emptyTitle={emptyTitle}
                            emptyHint={emptyHint}
                        />
                    )}
                </div>
                {footer}
            </List>
        </ActivityCardFrame>
    )
}

/**
 * A list card's body without the list: `rowCount` empty row slots with
 * `overlay` laid over them, then the footer. Gives any content (e.g. a map)
 * exactly the height of an `ActivityCard` with the same `rowCount`.
 */
export function ActivityCardOverlayBody({
    rowCount,
    overlay,
    footer,
    overlayClassName,
}: {
    rowCount: number
    overlay: ReactNode
    footer?: ReactNode
    overlayClassName?: string
}) {
    return (
        <List collapsible={false} className={styles.activityList}>
            <div className={styles.activityRows}>
                {Array.from({ length: rowCount }, (_, index) => (
                    <PlaceholderRow key={index} skeleton={false} />
                ))}
                <div className={cn(styles.activityOverlay, overlayClassName)}>
                    {overlay}
                </div>
            </div>
            {footer}
        </List>
    )
}

/**
 * The "View all …" row at the bottom of an activity card. Without `href` it
 * does nothing yet, and says so in red on hover.
 */
export function ViewAllRow({ label, href }: { label: string; href?: string }) {
    return (
        <NavigationRow
            href={href}
            className={cn(
                styles.viewAllRow,
                styles.viewAllRowCompact,
                !href && styles.viewAllRowPending
            )}
            label={
                <span className={styles.viewAllRowLabel}>
                    {href ? (
                        label
                    ) : (
                        <>
                            <span className={styles.viewAllRowDefaultText}>
                                {label}
                            </span>
                            <span className={styles.viewAllRowPendingText}>
                                Not implemented yet
                                <FiX size={13} aria-hidden="true" />
                            </span>
                        </>
                    )}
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
