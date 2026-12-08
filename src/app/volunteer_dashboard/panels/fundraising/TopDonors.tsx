import { ChartFormFilter } from './ChartFormFilter'
import { formatCurrency } from './fundraising.helpers'
import styles from './page.module.css'
import { isLoadingFreshData, loadErrorDetail } from './queryStatus'
import { useChartFormOptions } from './useFundraisingChartData'
import {
    getDateRangeMenuProps,
    useFundraisingDateRange,
    type FundraisingDateRange,
} from './useFundraisingDateRange'
import { joinName } from '@/app/volunteer_dashboard/panels/membership/membership.helpers'
import {
    ActivityCard,
    ActivityCardListBody,
    ActivityCardRowTitle,
} from '@/components/common/activity_card'
import {
    DropdownButton,
    DropdownMenuDateRange,
} from '@/components/common/dropdown'
import { NavigationRow } from '@/components/common/list'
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
        <NavigationRow
            href={`${DONORS_HREF}?email=${encodeURIComponent(donor.email)}`}
            label={
                <ActivityCardRowTitle>
                    {joinName(donor.firstName, donor.lastName) ?? donor.email}
                </ActivityCardRowTitle>
            }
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
    const shownRange = matchPanel ? panelRange : dateRange
    const { startDate, endDate } = shownRange
    const [selectedForms, setSelectedForms] = useState<string[]>([])
    const formOptions = useChartFormOptions(startDate, endDate, selectedForms)

    const donorsQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/donors',
            startDate ?? null,
            endDate ?? null,
            selectedForms,
            TOP_DONORS_COUNT,
        ],
        queryFn: ({ signal }) =>
            actblueQueries.getFundraisingDonors({
                startDate: startDate?.toISOString(),
                endDate: endDate?.toISOString(),
                forms: selectedForms.length > 0 ? selectedForms : undefined,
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
            footer={{
                variant: 'viewAll',
                label: 'View all donors',
                href: DONORS_HREF,
            }}
            headerRight={
                <>
                    <ChartFormFilter
                        options={formOptions}
                        selected={selectedForms}
                        onChange={setSelectedForms}
                    />
                    <DropdownButton
                        type="button"
                        label={shownRange.selectedRangeLabel}
                        leadingIcon={<FiCalendar size={14} />}
                        menu={
                            <DropdownMenuDateRange
                                {...getDateRangeMenuProps(
                                    shownRange,
                                    allTimeFirst
                                )}
                                allowUnchanged={matchPanel}
                                onApply={(next) => {
                                    dateRange.applyRange(next)
                                    setMatchPanel(false)
                                }}
                            />
                        }
                    />
                </>
            }
        >
            <ActivityCardListBody
                rowCount={TOP_DONORS_COUNT}
                loading={isLoadingFreshData(donorsQuery)}
                error={loadErrorDetail(donorsQuery)}
                errorTitle="Could not load donors"
                onRetry={() => void donorsQuery.refetch()}
                emptyTitle="No donations in this range"
                emptyHint="No one gave between these dates. Try a longer date range."
            >
                {donors.map((donor) => (
                    <DonorRow key={donor.email} donor={donor} />
                ))}
            </ActivityCardListBody>
        </ActivityCard>
    )
}
