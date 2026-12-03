import { isLoadingFreshData, loadErrorMessage } from './queryStatus'
import type { ChartPoint } from '@/components/common/charts/DualAxisBarLineChart'
import type {
    ChartBucket,
    ChartGranularityMode,
} from '@/components/common/charts/timeBuckets'
import { useActblueQueries } from '@/queries'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

function formatFullLabel(
    anchor: Date,
    granularity: Exclude<ChartGranularityMode, 'auto'>
): string {
    if (granularity === 'year') return String(anchor.getFullYear())

    if (granularity === 'hour') {
        return anchor.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
        })
    }

    if (granularity === 'quarter') {
        const quarter = Math.floor(anchor.getMonth() / 3) + 1
        return `Q${quarter} ${anchor.getFullYear()}`
    }

    if (granularity === 'month') {
        return anchor.toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
        })
    }

    if (granularity === 'week') {
        return `Week of ${anchor.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        })}`
    }

    return anchor.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    })
}

/** Fetches totals for every chart bar in one request and builds the points. */
export function useFundraisingChartData(chartBuckets: ChartBucket[]) {
    const actblueQueries = useActblueQueries()

    const chartQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/timeseries',
            chartBuckets.map(({ start, end }) => [start, end]),
        ],
        queryFn: ({ signal }) =>
            actblueQueries.getFundraisingTimeseries(
                {
                    buckets: chartBuckets.map(({ start, end }) => ({
                        start,
                        end,
                    })),
                },
                { signal }
            ),
        enabled: actblueQueries.ready && chartBuckets.length > 0,
        staleTime: 60_000,
        placeholderData: keepPreviousData,
    })

    const chartPoints = useMemo<ChartPoint[]>(() => {
        // Matched by start time so data kept from the previous range (while a
        // zoom loads) only fills the bars it actually covers.
        const totalsByStart = new Map(
            (chartQuery.data ?? []).map((row) => [row.start.getTime(), row])
        )

        return chartBuckets.map((bucket) => {
            const data = totalsByStart.get(bucket.start.getTime())

            return {
                key: bucket.key,
                anchor: bucket.anchor,
                start: bucket.start,
                end: bucket.end,
                granularity: bucket.granularity,
                label: bucket.label,
                fullLabel: formatFullLabel(bucket.anchor, bucket.granularity),
                primaryBarValue: data?.oneTimeDollarsRaised ?? 0,
                secondaryBarValue: data?.recurringDollarsRaised ?? 0,
                lineValue: data?.totalContributionCount ?? 0,
                unavailable: chartQuery.isError,
            }
        })
    }, [chartBuckets, chartQuery.data, chartQuery.isError])

    return {
        chartPoints,
        chartLoading: isLoadingFreshData(chartQuery),
        chartLoadError: loadErrorMessage("The chart couldn't load", chartQuery),
        retryChart: () => void chartQuery.refetch(),
    }
}
