'use client'

import styles from './ActivityCard.module.css'
import buttonStyles from '@/components/common/buttons/Button.module.css'
import {
    List,
    ListRowLabel,
    ListRowSkeletonBar,
    NavigationRow,
} from '@/components/common/list'
import rowStyles from '@/components/common/list/ListRow.module.css'
import tagStyles from '@/components/common/navigation_stack/navigation_button/TagSection.module.css'
import { cn } from '@/util'
import {
    Children,
    createContext,
    useContext,
    useId,
    type ReactNode,
} from 'react'
import type { IconType } from 'react-icons'
import { FiX } from 'react-icons/fi'

/*
 * How To Use:
 *
 * ActivityCard is the root of a small dashboard card. It always draws the same
 * card and header band, and an optional footer. What goes between them is up
 * to you: pass one of the activity card bodies as children.
 *
 * Every body makes room for the same number of rows (`rowCount`), so cards
 * side by side line up even while loading, empty or failed.
 *
 *
 *
 * ActivityCardProps:
 * - title: Text in the header band.
 * - icon: Icon in the header tile. The body reuses it in its empty and
 *         error views.
 * - headerRight: Controls at the right end of the header (filters, date
 *                pickers). While one of their dropdowns is open the card lets
 *                it overflow and sits above its neighbours.
 * - footer: Optional footer, see FooterVariants.
 * - className: Additional CSS class applied to the card.
 * - children: The body.
 *
 *
 * Bodies:
 *     - ActivityCardListBody: Rows, with built-in loading, empty and error
 *                             views.
 *     - ActivityCardContentBody: Any content (e.g. a map) laid over the row slots,
 *                            with a built-in error view.
 *
 *
 * FooterVariants:
 *     - { variant: 'viewAll', label, href? }: A centered "View all" link with
 *       a small chevron. Leave `href` out while the page doesn't exist yet;
 *       the row then reads "Not implemented yet" in red on hover.
 *     - { variant: 'custom', children, className? }: Your own content (e.g. a
 *       map's count readout), centered in a footer as tall as the "View all"
 *       one.
 *
 *
 *
 * Example usage:
 *
 * import { ActivityCard, ActivityCardListBody } from '@/components/common'
 *
 *
 * <ActivityCard
 *     title="Top Donors"
 *     icon={FaDollarSign}
 *     headerRight={<DateRangeDropdown />}
 *     footer={{ variant: 'viewAll', label: 'View all donors', href: DONORS_HREF }}
 * >
 *     <ActivityCardListBody
 *         rowCount={5}
 *         loading={query.isPending}
 *         error={query.isError ? query.error.message : null}
 *         errorTitle="Could not load donors"
 *         onRetry={() => void query.refetch()}
 *         emptyTitle="No donations in this range"
 *     >
 *         {donors.map((donor) => <DonorRow key={donor.email} donor={donor} />)}
 *     </ActivityCardListBody>
 * </ActivityCard>
 *
 */

export type ActivityCardFooterProps =
    | { variant: 'viewAll'; label: string; href?: string }
    | { variant: 'custom'; children: ReactNode; className?: string }

export interface ActivityCardProps {
    title: string
    icon: IconType
    headerRight?: ReactNode
    footer?: ActivityCardFooterProps
    className?: string
    children: ReactNode
}

/** The card's icon, so its body can reuse it in the empty and error views. */
const ActivityCardIconContext = createContext<IconType | undefined>(undefined)

export function ActivityCard({
    title,
    icon: Icon,
    headerRight,
    footer,
    className,
    children,
}: ActivityCardProps) {
    const titleId = useId()

    return (
        <section
            className={cn(styles.card, className)}
            aria-labelledby={titleId}
        >
            <header className={styles.header}>
                <span className={styles.tileIcon} aria-hidden="true">
                    <Icon size={17} />
                </span>
                <h3 id={titleId} className={styles.title}>
                    {title}
                </h3>
                {headerRight != null && (
                    <div
                        className={styles.headerRight}
                        data-activity-card-controls
                    >
                        {headerRight}
                    </div>
                )}
            </header>
            <ActivityCardIconContext.Provider value={Icon}>
                {children}
            </ActivityCardIconContext.Provider>
            {footer && <Footer {...footer} />}
        </section>
    )
}

function ViewAllRow({ label, href }: { label: string; href?: string }) {
    return (
        <NavigationRow
            href={href}
            className={cn(styles.viewAll, !href && styles.viewAllPending)}
            label={
                <span className={styles.viewAllLabel}>
                    {href ? (
                        label
                    ) : (
                        <>
                            <span className={styles.viewAllDefaultText}>
                                {label}
                            </span>
                            <span className={styles.viewAllPendingText}>
                                Not implemented yet
                                <FiX size={13} aria-hidden="true" />
                            </span>
                        </>
                    )}
                    <span
                        className={cn(
                            buttonStyles.navAffordance,
                            styles.viewAllChevron
                        )}
                        aria-hidden="true"
                    />
                </span>
            }
        />
    )
}

function Footer(props: ActivityCardFooterProps) {
    return (
        <footer className={styles.footer}>
            {props.variant === 'viewAll' ? (
                <ViewAllRow label={props.label} href={props.href} />
            ) : (
                <div className={cn(styles.footerCustom, props.className)}>
                    {props.children}
                </div>
            )}
        </footer>
    )
}

/*
 * How BodyVariants Works:
 *
 * The shared base of every body type (body_types/ListBody,
 * body_types/ContentBody). Not exported from the folder: pages use a body
 * type instead.
 *
 * It always draws exactly `rowCount` row slots, so every card is the same
 * height. Slots without a row are filled with invisible spacers, or skeleton
 * bars while loading. On top of the slots it shows, in this order:
 *
 *     - error: the error view (red icon and title, the reason, Retry).
 *     - content: the given content, filling the body.
 *     - emptyTitle (when loaded with no rows): the empty view.
 *
 * The icon in the error and empty views is the card's own icon.
 *
 *
 *
 * BodyVariantsProps:
 * - rowCount: Row slots to draw.
 * - loading: Skeleton bars in the empty slots; rows are hidden.
 * - rows: Rows to show in the slots (at most `rowCount`).
 * - error / errorTitle / onRetry: The error view; Retry shows with `onRetry`.
 * - emptyTitle / emptyHint: The empty view, when there are no rows.
 * - content / contentClassName: Content laid over the slots.
 *
 */

export interface BodyVariantsProps {
    rowCount: number
    loading?: boolean
    rows?: ReactNode
    error?: string | null
    errorTitle?: string
    onRetry?: () => void
    emptyTitle?: string
    emptyHint?: string
    content?: ReactNode
    contentClassName?: string
}

/** An empty two-line row, as tall as a real one; skeleton bars while loading. */
function PlaceholderRow({ skeleton }: { skeleton: boolean }) {
    const seed = useId()
    return (
        <div
            className={cn(rowStyles.row, !skeleton && styles.spacerRow)}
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

/** The empty view, or the error view when `error` is set. */
function StateView({
    icon: Icon,
    error,
    errorTitle = 'Could not load',
    onRetry,
    emptyTitle,
    emptyHint,
}: Pick<
    BodyVariantsProps,
    'error' | 'errorTitle' | 'onRetry' | 'emptyTitle' | 'emptyHint'
> & { icon?: IconType }) {
    const hint = error ?? emptyHint

    return (
        <div className={styles.state} role={error ? 'alert' : 'status'}>
            {Icon && (
                <span
                    className={cn(
                        styles.stateIcon,
                        error
                            ? tagStyles.tagLabelLightRed
                            : styles.stateIconNeutral
                    )}
                    aria-hidden="true"
                >
                    <Icon size={18} />
                </span>
            )}
            <p
                className={cn(
                    styles.stateTitle,
                    error && styles.stateTitleError
                )}
            >
                {error ? errorTitle : emptyTitle}
            </p>
            {hint && <p className={styles.stateHint}>{hint}</p>}
            {error && onRetry && (
                <button
                    type="button"
                    className={styles.retry}
                    onClick={onRetry}
                >
                    Retry
                </button>
            )}
        </div>
    )
}

export function BodyVariants({
    rowCount,
    loading = false,
    rows,
    error,
    errorTitle,
    onRetry,
    emptyTitle,
    emptyHint,
    content,
    contentClassName,
}: BodyVariantsProps) {
    const icon = useContext(ActivityCardIconContext)
    const shownRows = loading || error ? null : rows
    const rowsShown = Children.count(shownRows)
    const emptySlots = Math.max(0, rowCount - rowsShown)
    const showEmpty = !loading && rowsShown === 0 && emptyTitle != null

    return (
        <List collapsible={false} loading={loading} className={styles.list}>
            <div className={styles.rows}>
                {shownRows}
                {Array.from({ length: emptySlots }, (_, index) => (
                    <PlaceholderRow key={index} skeleton={loading} />
                ))}
                {error ? (
                    <StateView
                        icon={icon}
                        error={error}
                        errorTitle={errorTitle}
                        onRetry={onRetry}
                    />
                ) : content != null ? (
                    <div className={cn(styles.content, contentClassName)}>
                        {content}
                    </div>
                ) : (
                    showEmpty && (
                        <StateView
                            icon={icon}
                            emptyTitle={emptyTitle}
                            emptyHint={emptyHint}
                        />
                    )
                )}
            </div>
        </List>
    )
}
