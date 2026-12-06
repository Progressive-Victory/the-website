import { ActivityCard, ViewAllRow } from './ActivityCard'
import { FundraisingDateRangeDropdown } from './FundraisingDateRangeDropdown'
import { formatCurrency } from './fundraising.helpers'
import styles from './page.module.css'
import { isLoadingFreshData, loadErrorMessage } from './queryStatus'
import {
    useFundraisingDateRange,
    type FundraisingDateRange,
} from './useFundraisingDateRange'
import { joinName } from '@/app/volunteer_dashboard/panels/membership/membership.helpers'
import { ListRowLabel } from '@/components/common/list'
import rowStyles from '@/components/common/list/ListRow.module.css'
import { useActblueQueries } from '@/queries'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ActBlueFundraisingDonorsResponse } from 'pv-contracts/responses'
import { useState } from 'react'
import { FaDollarSign } from 'react-icons/fa'
import { FiCalendar } from 'react-icons/fi'

const DONORS_HREF = '/volunteer_dashboard/panels/donors'
/** Row slots, matching the other activity cards. */
const TOP_DONORS_COUNT = 5

function DonorRow({
    donor,
}: {
    donor: ActBlueFundraisingDonorsResponse[number]
}) {
    const count = donor.contributionCount
    return (
        <div className={rowStyles.row}>
            <ListRowLabel
                label={joinName(donor.firstName, donor.lastName) ?? donor.email}
                sublabel={
                    <>
                        <strong className={styles.recentAmount}>
                            {formatCurrency(donor.dollarsRaised)}
                        </strong>
                        {' given • '}
                        <strong className={styles.recentAmount}>
                            {count.toLocaleString()}
                        </strong>
                        {count === 1 ? ' contribution' : ' contributions'}
                    </>
                }
            />
        </div>
    )
}

/** The donors who gave the most in the card's range, or the panel's. */
export function TopDonors({
    panelRange,
    allTimeFirst,
}: {
    panelRange: FundraisingDateRange
    allTimeFirst?: Date
}) {
    const actblueQueries = useActblueQueries()
    const dateRange = useFundraisingDateRange()
    const [matchPanel, setMatchPanel] = useState(true)
    const { startDate, endDate } = matchPanel ? panelRange : dateRange

    const donorsQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/donors',
            startDate ?? null,
            endDate ?? null,
            TOP_DONORS_COUNT,
        ],
        queryFn: ({ signal }) =>
            actblueQueries.getFundraisingDonors({
                startDate: startDate?.toISOString(),
                endDate: endDate?.toISOString(),
                limit: TOP_DONORS_COUNT,
                signal,
            }),
        enabled: actblueQueries.ready,
        placeholderData: keepPreviousData,
    })

    const donors = donorsQuery.data ?? []

    return (
        <ActivityCard
            title="Top Donors"
            icon={FaDollarSign}
            rowCount={TOP_DONORS_COUNT}
            loading={isLoadingFreshData(donorsQuery)}
            error={loadErrorMessage("Couldn't load top donors", donorsQuery)}
            onRetry={() => void donorsQuery.refetch()}
            emptyTitle="No donations in this range"
            emptyHint="No one gave between these dates. Try a longer date range."
            footer={<ViewAllRow label="View all donors" href={DONORS_HREF} />}
            headerRight={
                <FundraisingDateRangeDropdown
                    dateRange={dateRange}
                    allTimeFirst={allTimeFirst}
                    leadingIcon={<FiCalendar size={14} />}
                    fitToViewport={false}
                    match={{
                        source: panelRange,
                        active: matchPanel,
                        onChange: setMatchPanel,
                    }}
                />
            }
        >
            {donors.map((donor) => (
                <DonorRow key={donor.email} donor={donor} />
            ))}
        </ActivityCard>
    )
}
