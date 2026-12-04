import { ActivityCard, ViewAllRow } from './ActivityCard'
import { FaDollarSign } from 'react-icons/fa'

const DONORS_HREF = '/volunteer_dashboard/panels/donors'
/** Row slots, matching the other activity cards. */
const TOP_DONORS_COUNT = 5

/** Placeholder until there's a top donors query: an empty card with its "View all" link. */
export function TopDonors() {
    return (
        <ActivityCard
            title="Top Donors"
            icon={FaDollarSign}
            rowCount={TOP_DONORS_COUNT}
            loading={false}
            error={null}
            onRetry={() => undefined}
            emptyTitle="Coming soon"
            emptyHint="The biggest donors in this date range will show here."
            footer={<ViewAllRow label="View all donors" href={DONORS_HREF} />}
        >
            {[]}
        </ActivityCard>
    )
}
