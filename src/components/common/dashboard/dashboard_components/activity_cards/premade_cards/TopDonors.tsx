import { ActivityCard } from '../ActivityCard'
import {
    ActivityCardListBody,
    ActivityCardRowAmount,
    ActivityCardRowTitle,
} from '../content_types/ListBody'
import {
    FundraisingFiltersContext,
    getDateRangeMenuProps,
    useChartFormOptions,
    useFundraisingDateRange,
} from '@/app/volunteer_dashboard/panels/fundraising/fundraising.helpers'
import { joinName } from '@/app/volunteer_dashboard/panels/membership/membership.helpers'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuHeader,
    DropdownMenuDateRange,
} from '@/components/common/dropdown'
import { NavigationRow } from '@/components/common/list'
import { MultiSelectFilter } from '@/components/common/multi_select_filter/MultiSelectFilter'
import { useActblueQueries } from '@/queries'
import { formatCurrency, isLoadingFreshData, loadErrorDetail } from '@/util'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ActBlueFundraisingDonorsResponse } from 'pv-contracts/responses'
import { useContext, useState } from 'react'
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
                    <ActivityCardRowAmount>
                        {formatCurrency(donor.dollarsRaised)}
                    </ActivityCardRowAmount>
                    {' given • '}
                    <ActivityCardRowAmount>
                        {count.toLocaleString()}
                    </ActivityCardRowAmount>
                    {count === 1 ? ' contribution' : ' contributions'}
                </>
            }
        />
    )
}

/** The donors who gave the most in the card's range, or the dashboard's. */
export function TopDonors() {
    const actblueQueries = useActblueQueries()
    const panel = useContext(FundraisingFiltersContext)
    const dateRange = useFundraisingDateRange()
    const [matchPanel, setMatchPanel] = useState(true)
    const followingPanel = matchPanel && panel != null
    const shownRange = followingPanel ? panel : dateRange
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
                    <MultiSelectFilter
                        title="Contribution Forms"
                        options={formOptions}
                        selected={selectedForms}
                        onChange={setSelectedForms}
                    />
                    <DropdownButton
                        type="button"
                        label={shownRange.selectedRangeLabel}
                        leadingIcon={<FiCalendar size={14} />}
                        menu={
                            <DropdownMenu>
                                <DropdownMenuHeader title="Select date range" />
                                <DropdownMenuDateRange
                                    {...getDateRangeMenuProps(
                                        shownRange,
                                        panel?.allTimeFirst
                                    )}
                                    allowUnchanged={followingPanel}
                                    onApply={(next) => {
                                        dateRange.applyRange(next)
                                        setMatchPanel(false)
                                    }}
                                />
                            </DropdownMenu>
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
