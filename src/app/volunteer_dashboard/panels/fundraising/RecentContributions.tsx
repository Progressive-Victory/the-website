import { HoverTooltip } from './HoverTooltip'
import { LoadError } from './LoadError'
import {
    formatCurrency,
    formatReportingDateTime,
    formatTimeAgo,
} from './fundraising.helpers'
import styles from './page.module.css'
import { isLoadingFreshData, loadErrorMessage } from './queryStatus'
import buttonStyles from '@/components/common/buttons/Button.module.css'
import { List, NavigationRow } from '@/components/common/list'
import tagStyles from '@/components/common/navigation_stack/navigation_button/TagSection.module.css'
import { useActblueQueries } from '@/queries'
import { cn } from '@/util'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ActBlueDonationPacket } from 'pv-contracts/data'
import { SortDirection } from 'pv-contracts/requests'
import { useId } from 'react'
import { FaMoneyBills } from 'react-icons/fa6'

const RECENT_COUNT = 5
const CONTRIBUTIONS_HREF = '/volunteer_dashboard/panels/contributions'

/** How long the donor has given, counting this payment (sequence starts at 0). */
function RecurringTooltipContent({
    contribution,
}: {
    contribution: ActBlueDonationPacket
}) {
    const count = contribution.sequence + 1
    const unit = contribution.recurringPeriod === 'weekly' ? 'week' : 'month'

    return `Recurring for ${count} ${unit}${count === 1 ? '' : 's'}`
}

function ContributionRow({
    contribution,
}: {
    contribution: ActBlueDonationPacket
}) {
    const amount = formatCurrency(contribution.amount)

    return (
        <NavigationRow
            href={`${CONTRIBUTIONS_HREF}?lineitemId=${contribution.lineitemId}`}
            label={`${contribution.firstName} ${contribution.lastName}`}
            sublabel={
                <>
                    <strong className={styles.recentAmount}>{amount}</strong>
                    {' • '}
                    <time
                        dateTime={contribution.paidAt.toISOString()}
                        title={`${formatReportingDateTime(contribution.paidAt)} ET`}
                    >
                        {formatTimeAgo(contribution.paidAt)}
                    </time>
                </>
            }
            value={
                contribution.isRecurring ? (
                    <HoverTooltip
                        placement="left"
                        content={
                            <RecurringTooltipContent
                                contribution={contribution}
                            />
                        }
                    >
                        <span
                            className={cn(
                                tagStyles.tagLabel,
                                tagStyles.tagLabelGreen
                            )}
                        >
                            {contribution.sequence === 0
                                ? 'New Recurring'
                                : 'Recurring'}
                        </span>
                    </HoverTooltip>
                ) : (
                    <span className={tagStyles.tagLabel}>One-Time</span>
                )
            }
        />
    )
}

/** The latest contributions overall; not affected by the panel's date range. */
export function RecentContributions() {
    const actblueQueries = useActblueQueries()
    const titleId = useId()

    const recentQuery = useQuery({
        queryKey: ['/actblue/contributions', 'recent', RECENT_COUNT],
        queryFn: ({ signal }) =>
            actblueQueries.getContributions({
                search: {
                    page: 0,
                    limit: RECENT_COUNT,
                    sortField: 'paid_at',
                    sort: SortDirection.DESC,
                },
                signal,
            }),
        enabled: actblueQueries.ready,
        staleTime: 60_000,
        placeholderData: keepPreviousData,
    })

    const loading = isLoadingFreshData(recentQuery)
    const contributions = recentQuery.data?.data ?? []
    const loadError = loadErrorMessage(
        "Couldn't load recent contributions",
        recentQuery
    )

    return (
        <section className={styles.activityCard} aria-labelledby={titleId}>
            <header className={styles.activityCardHeader}>
                <span className={styles.activityTileIcon} aria-hidden="true">
                    <FaMoneyBills size={17} />
                </span>
                <h3 id={titleId} className={styles.activityCardTitle}>
                    Recent Contributions
                </h3>
            </header>
            <List
                collapsible={false}
                loading={loading}
                className={styles.activityList}
            >
                {loading &&
                    Array.from({ length: RECENT_COUNT }, (_, index) => (
                        <NavigationRow key={index} label="" />
                    ))}
                {!loading && loadError && (
                    <LoadError
                        message={loadError}
                        onRetry={() => void recentQuery.refetch()}
                    />
                )}
                {!loading && !loadError && contributions.length === 0 && (
                    <p className={styles.recentEmpty}>No contributions yet.</p>
                )}
                {!loading &&
                    contributions.map((contribution) => (
                        <ContributionRow
                            key={contribution.lineitemId}
                            contribution={contribution}
                        />
                    ))}
                <NavigationRow
                    href={CONTRIBUTIONS_HREF}
                    className={cn(styles.viewAllRow, styles.viewAllRowCompact)}
                    label={
                        <span className={styles.viewAllRowLabel}>
                            View all contributions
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
            </List>
        </section>
    )
}
