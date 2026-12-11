import { ActivityCard } from '../ActivityCard'
import {
    ActivityCardListBody,
    ActivityCardRowAmount,
    ActivityCardRowTitle,
} from '../content_types/ListBody'
import styles from './RecentContributions.module.css'
import { HoverTooltip } from '@/components/common/hover_tooltip/HoverTooltip'
import { NavigationRow } from '@/components/common/list'
import tagStyles from '@/components/common/navigation_stack/navigation_button/TagSection.module.css'
import { useActblueQueries } from '@/queries'
import {
    cn,
    formatCurrency,
    formatReportingDateTime,
    formatTimeAgo,
    isLoadingFreshData,
    loadErrorDetail,
} from '@/util'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ActBlueDonationPacket } from 'pv-contracts/data'
import { SortDirection } from 'pv-contracts/requests'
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
            label={
                <span className={styles.titleRow}>
                    <ActivityCardRowTitle>
                        {`${contribution.firstName} ${contribution.lastName}`}
                    </ActivityCardRowTitle>
                    {contribution.isFirstDonation && (
                        <span className={styles.firstTimePill}>First-time</span>
                    )}
                </span>
            }
            sublabel={
                <>
                    <ActivityCardRowAmount>{amount}</ActivityCardRowAmount>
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
    const loadError = loadErrorDetail(recentQuery)

    return (
        <ActivityCard
            title="Recent Contributions"
            icon={FaMoneyBills}
            footer={{
                variant: 'viewAll',
                label: 'View all contributions',
                href: CONTRIBUTIONS_HREF,
            }}
        >
            <ActivityCardListBody
                rowCount={RECENT_COUNT}
                loading={loading}
                error={loadError}
                errorTitle="Could not load contributions"
                onRetry={() => void recentQuery.refetch()}
                emptyTitle="No contributions yet"
                emptyHint="New contributions will show up here as soon as they come in."
            >
                {contributions.map((contribution) => (
                    <ContributionRow
                        key={contribution.lineitemId}
                        contribution={contribution}
                    />
                ))}
            </ActivityCardListBody>
        </ActivityCard>
    )
}
