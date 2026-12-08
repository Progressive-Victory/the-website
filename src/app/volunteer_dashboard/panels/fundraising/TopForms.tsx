import { formatCurrency } from './fundraising.helpers'
import styles from './page.module.css'
import { isLoadingFreshData, loadErrorDetail } from './queryStatus'
import {
    getDateRangeMenuProps,
    useFundraisingDateRange,
    type FundraisingDateRange,
} from './useFundraisingDateRange'
import {
    ActivityCard,
    ActivityCardListBody,
    ActivityCardRowTitle,
} from '@/components/common/activity_card'
import {
    DropdownButton,
    DropdownMenuDateRange,
} from '@/components/common/dropdown'
import { ListRowLabel } from '@/components/common/list'
import rowStyles from '@/components/common/list/ListRow.module.css'
import { useActblueQueries } from '@/queries'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ActBlueFundraisingFormsResponse } from 'pv-contracts/responses'
import { useState } from 'react'
import { FaFileInvoiceDollar } from 'react-icons/fa6'
import { FiCalendar } from 'react-icons/fi'

const TOP_FORMS_COUNT = 5

function FormRow({ form }: { form: ActBlueFundraisingFormsResponse[number] }) {
    const count = form.contributionCount
    return (
        <div className={rowStyles.row}>
            <ListRowLabel
                label={<ActivityCardRowTitle>{form.form}</ActivityCardRowTitle>}
                sublabel={
                    <>
                        <strong className={styles.recentAmount}>
                            {formatCurrency(form.dollarsRaised)}
                        </strong>
                        {' raised • '}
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

/** The forms that raised the most in the card's range, or the panel's. */
export function TopForms({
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

    const formsQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/forms',
            startDate ?? null,
            endDate ?? null,
            TOP_FORMS_COUNT,
        ],
        queryFn: ({ signal }) =>
            actblueQueries.getFundraisingForms({
                startDate: startDate?.toISOString(),
                endDate: endDate?.toISOString(),
                limit: TOP_FORMS_COUNT,
                signal,
            }),
        enabled: actblueQueries.ready,
        placeholderData: keepPreviousData,
    })

    const forms = formsQuery.data ?? []

    return (
        <ActivityCard
            title="Top Forms"
            icon={FaFileInvoiceDollar}
            footer={{ variant: 'viewAll', label: 'View all forms' }}
            headerRight={
                <DropdownButton
                    type="button"
                    label={shownRange.selectedRangeLabel}
                    leadingIcon={<FiCalendar size={14} />}
                    menu={
                        <DropdownMenuDateRange
                            {...getDateRangeMenuProps(shownRange, allTimeFirst)}
                            allowUnchanged={matchPanel}
                            onApply={(next) => {
                                dateRange.applyRange(next)
                                setMatchPanel(false)
                            }}
                        />
                    }
                />
            }
        >
            <ActivityCardListBody
                rowCount={TOP_FORMS_COUNT}
                loading={isLoadingFreshData(formsQuery)}
                error={loadErrorDetail(formsQuery)}
                errorTitle="Could not load forms"
                onRetry={() => void formsQuery.refetch()}
                emptyTitle="No donations in this range"
                emptyHint="No form raised money between these dates. Try a longer date range."
            >
                {forms.map((form) => (
                    <FormRow key={form.form} form={form} />
                ))}
            </ActivityCardListBody>
        </ActivityCard>
    )
}
