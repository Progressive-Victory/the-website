import { ActivityCard, ViewAllRow } from './ActivityCard'
import { formatCurrency } from './fundraising.helpers'
import styles from './page.module.css'
import { isLoadingFreshData, loadErrorMessage } from './queryStatus'
import { ListRowLabel } from '@/components/common/list'
import rowStyles from '@/components/common/list/ListRow.module.css'
import { useActblueQueries } from '@/queries'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ActBlueFundraisingFormsResponse } from 'pv-contracts/responses'
import { FaFileInvoiceDollar } from 'react-icons/fa6'

const TOP_FORMS_COUNT = 5

function FormRow({ form }: { form: ActBlueFundraisingFormsResponse[number] }) {
    const count = form.contributionCount
    return (
        <div className={rowStyles.row}>
            <ListRowLabel
                label={form.form}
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

/** The forms that raised the most in the panel's selected date range. */
export function TopForms({
    startDate,
    endDate,
}: {
    startDate: Date | null
    endDate: Date | null
}) {
    const actblueQueries = useActblueQueries()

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
            rowCount={TOP_FORMS_COUNT}
            loading={isLoadingFreshData(formsQuery)}
            error={loadErrorMessage("Couldn't load top forms", formsQuery)}
            onRetry={() => void formsQuery.refetch()}
            emptyTitle="No donations in this range"
            emptyHint="No form raised money between these dates. Try a longer date range."
            footer={<ViewAllRow label="View all forms" />}
        >
            {forms.map((form) => (
                <FormRow key={form.form} form={form} />
            ))}
        </ActivityCard>
    )
}
