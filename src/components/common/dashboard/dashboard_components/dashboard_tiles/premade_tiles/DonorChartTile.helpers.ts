import type { ChartPoint } from '@/components/common/charts/DualAxisBarLineChart'
import {
    buildChartBuckets,
    getValidChartGranularityModes,
    type ChartBucket,
    type ChartGranularityMode,
} from '@/components/common/charts/timeBuckets'
import { useActblueQueries } from '@/queries'
import {
    getExtendedEndForXToDatePreset,
    getResolvedPresetRange,
    isLoadingFreshData,
    isXToDatePreset,
    loadErrorMessage,
    type DatePreset,
} from '@/util'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'

const ONE_DAY_MS = 24 * 60 * 60 * 1000

export type ChartBarDisplayMode = 'grouped' | 'stacked'

interface DateRange {
    start: Date
    end: Date
}

interface ChartViewOptions {
    startDate: Date | null
    endDate: Date | null
    committedPreset: DatePreset | null
    showFullXToDateSpan: boolean
    zoomEnabled: boolean
    allTimeFirst: Date | undefined
}

export function getXToDatePeriodName(
    preset: DatePreset | null,
    granularityMode: ChartGranularityMode
): string {
    if (preset === 'Year To Date') return 'Year'
    if (preset === 'Month To Date') return 'Month'
    if (preset === 'Week To Date') return 'Week'
    if (preset === 'Today' && granularityMode === 'hour') return 'Hour'
    return 'Date'
}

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

function isSameLocalDay(a: Date, b: Date): boolean {
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) {
        return false
    }

    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    )
}

function isChartViewOverrideActive(
    override: DateRange | null,
    selectedStart: Date | null | undefined,
    selectedEnd: Date | null | undefined
): boolean {
    if (!override) return false
    return (
        override.start.getTime() !== (selectedStart?.getTime() ?? NaN) ||
        override.end.getTime() !== (selectedEnd?.getTime() ?? NaN)
    )
}

// Zooming back out to the selected range (or to the same day of a one-day
// range) should clear the zoom instead of storing an identical override.
function coversSelectedRange(
    range: DateRange,
    selectedStart: Date | null,
    selectedEnd: Date | null
): boolean {
    if (!selectedStart || !selectedEnd) return false

    if (
        range.start.getTime() === selectedStart.getTime() &&
        range.end.getTime() === selectedEnd.getTime()
    ) {
        return true
    }

    const selectedInclusiveMs =
        selectedEnd.getTime() - selectedStart.getTime() + 1000
    const selectedIsOneDayWindow =
        Number.isFinite(selectedInclusiveMs) &&
        selectedInclusiveMs >= ONE_DAY_MS &&
        selectedInclusiveMs < ONE_DAY_MS * 2

    return (
        selectedIsOneDayWindow &&
        isSameLocalDay(range.start, selectedStart) &&
        isSameLocalDay(range.end, selectedEnd)
    )
}

function getChartEndDate(
    committedPreset: DatePreset | null,
    start: Date | null,
    end: Date | null,
    showFullXToDateSpan: boolean
): Date | null {
    if (!showFullXToDateSpan || !isXToDatePreset(committedPreset)) return end
    return getExtendedEndForXToDatePreset(committedPreset, start, end)
}

/** Chart settings that change how the chart looks, not what data it shows. */
export function useChartDisplayOptions() {
    const [smoothLine, setSmoothLine] = useState(true)
    const [showAreaFill, setShowAreaFill] = useState(true)
    const [showDonationsLine, setShowDonationsLine] = useState(true)
    const [chartBarDisplayMode, setChartBarDisplayMode] =
        useState<ChartBarDisplayMode>('grouped')
    const [zoomEnabled, setZoomEnabled] = useState(true)
    const [showFullXToDateSpan, setShowFullXToDateSpan] = useState(false)

    return {
        smoothLine,
        showAreaFill,
        showDonationsLine,
        chartBarDisplayMode,
        zoomEnabled,
        showFullXToDateSpan,
        setSmoothLine,
        setShowAreaFill,
        setShowDonationsLine,
        setChartBarDisplayMode,
        setZoomEnabled,
        setShowFullXToDateSpan,
    }
}

/**
 * Which part of the timeline the chart shows (the selected range, or a range
 * zoomed into on the chart) and how it's split into bars.
 */
export function useChartView({
    startDate,
    endDate,
    committedPreset,
    showFullXToDateSpan,
    zoomEnabled,
    allTimeFirst,
}: ChartViewOptions) {
    const [granularityMode, setGranularityMode] =
        useState<ChartGranularityMode>('auto')
    const [chartViewOverrideRange, setChartViewOverrideRange] =
        useState<DateRange | null>(null)

    const selectedChartEndDate = useMemo(
        () =>
            getChartEndDate(
                committedPreset,
                startDate,
                endDate,
                showFullXToDateSpan
            ),
        [committedPreset, startDate, endDate, showFullXToDateSpan]
    )

    const chartViewStartDate = chartViewOverrideRange?.start ?? startDate

    const chartEndDate = useMemo(
        () =>
            chartViewOverrideRange
                ? chartViewOverrideRange.end
                : selectedChartEndDate,
        [chartViewOverrideRange, selectedChartEndDate]
    )

    const validGranularityModes = useMemo(() => {
        // An open-ended range (All Time) spans first donation → today.
        if (!chartViewStartDate && !chartEndDate) {
            const [start, end] = getResolvedPresetRange(
                'All Time',
                allTimeFirst
            )
            return getValidChartGranularityModes(
                allTimeFirst ? start : null,
                end
            )
        }
        return getValidChartGranularityModes(chartViewStartDate, chartEndDate)
    }, [chartViewStartDate, chartEndDate, allTimeFirst])

    const chartBuckets = useMemo(
        () =>
            buildChartBuckets(
                chartViewStartDate,
                chartEndDate,
                allTimeFirst,
                granularityMode,
                !chartViewOverrideRange && committedPreset === 'All Time'
            ),
        [
            chartViewStartDate,
            chartEndDate,
            allTimeFirst,
            granularityMode,
            chartViewOverrideRange,
            committedPreset,
        ]
    )

    // TODO: Resolve eslint errors by untangling props and state.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setChartViewOverrideRange(null)
    }, [startDate, endDate, committedPreset])

    useEffect(() => {
        if (!zoomEnabled) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setChartViewOverrideRange(null)
        }
    }, [zoomEnabled])

    useEffect(() => {
        if (!validGranularityModes.includes(granularityMode)) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setGranularityMode('auto')
        }
    }, [validGranularityModes, granularityMode])

    const applyChartViewOverrideRange = (range: DateRange) => {
        setChartViewOverrideRange(
            coversSelectedRange(range, startDate, selectedChartEndDate)
                ? null
                : range
        )
    }

    return {
        granularityMode,
        validGranularityModes,
        chartBuckets,
        chartViewOverrideActive: isChartViewOverrideActive(
            chartViewOverrideRange,
            startDate,
            selectedChartEndDate
        ),
        setGranularityMode,
        applyChartViewOverrideRange,
        resetChartViewToSelectedRange: () => setChartViewOverrideRange(null),
    }
}

/** Fetches totals for every chart bar in one request and builds the points. */
export function useChartData(chartBuckets: ChartBucket[], forms: string[]) {
    const actblueQueries = useActblueQueries()

    const chartQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/timeseries',
            chartBuckets.map(({ start, end }) => [start, end]),
            forms,
        ],
        queryFn: ({ signal }) =>
            actblueQueries.getFundraisingTimeseries(
                {
                    buckets: chartBuckets.map(({ start, end }) => ({
                        start,
                        end,
                    })),
                    forms: forms.length > 0 ? forms : undefined,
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
