'use client'

import { BodyVariants } from '../ActivityCard'
import styles from './ListBody.module.css'
import type { ReactNode } from 'react'

/*
 * How To Use:
 *
 * The body for an ActivityCard that lists rows (contributions, donors,
 * forms). It always takes up `rowCount` rows, filling the slots you don't use,
 * and handles loading, empty and failed states itself:
 *
 *     - loading: skeleton rows in every slot.
 *     - error: the error view (red icon and `errorTitle`, the reason, and a
 *              Retry button when `onRetry` is given).
 *     - no rows: the empty view (`emptyTitle` and `emptyHint`).
 *
 * Use list rows as children (ListRowLabel in a ListRow.module.css row,
 * NavigationRow, …), wrap long row titles in ActivityCardRowTitle, and
 * emphasise amounts in a sublabel with ActivityCardRowAmount.
 *
 *
 *
 * ActivityCardListBodyProps:
 * - rowCount: Row slots to reserve; the body's height never changes.
 * - loading: Show skeleton rows instead of children.
 * - error: Why loading failed. Set it to show the error view.
 * - errorTitle: Error view title, e.g. "Could not load donors".
 * - onRetry: Called by the error view's Retry button.
 * - emptyTitle: Empty view title, shown when loaded with no rows.
 * - emptyHint: Empty view text under the title.
 * - children: The rows (at most `rowCount`).
 *
 *
 *
 * Example usage:
 *
 * <ActivityCard title="Top Forms" icon={FaFileInvoiceDollar}>
 *     <ActivityCardListBody
 *         rowCount={5}
 *         loading={query.isPending}
 *         error={query.isError ? query.error.message : null}
 *         errorTitle="Could not load forms"
 *         onRetry={() => void query.refetch()}
 *         emptyTitle="No donations in this range"
 *     >
 *         {forms.map((form) => (
 *             <NavigationRow
 *                 key={form.form}
 *                 label={<ActivityCardRowTitle>{form.form}</ActivityCardRowTitle>}
 *             />
 *         ))}
 *     </ActivityCardListBody>
 * </ActivityCard>
 *
 */

export interface ActivityCardListBodyProps {
    rowCount: number
    loading?: boolean
    error?: string | null
    errorTitle?: string
    onRetry?: () => void
    emptyTitle: string
    emptyHint?: string
    children?: ReactNode
}

/** A row's title on one line, cut off with an ellipsis; the full text shows on hover. */
export function ActivityCardRowTitle({ children }: { children: string }) {
    return (
        <span className={styles.rowTitle} title={children}>
            {children}
        </span>
    )
}

export function ActivityCardRowAmount({ children }: { children: ReactNode }) {
    return <strong className={styles.rowAmount}>{children}</strong>
}

export function ActivityCardListBody({
    rowCount,
    loading = false,
    error,
    errorTitle,
    onRetry,
    emptyTitle,
    emptyHint,
    children,
}: ActivityCardListBodyProps) {
    return (
        <BodyVariants
            rowCount={rowCount}
            loading={loading}
            rows={children}
            error={error}
            errorTitle={errorTitle}
            onRetry={onRetry}
            emptyTitle={emptyTitle}
            emptyHint={emptyHint}
        />
    )
}
