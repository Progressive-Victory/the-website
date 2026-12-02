import {
    buildPeriodComparison,
    formatComparisonLabel,
    getComparisonChange,
    getComparisonRange,
    getExtendedEndForXToDatePreset,
    getPercentage,
    getPresetRange,
    getRaisedKickerLabel,
    getSelectedRangeLabel,
    isXToDatePreset,
    type Preset,
} from './fundraising.helpers'
import type { ChartPoint } from '@/components/common/charts/DualAxisBarLineChart'
import {
    buildChartBuckets,
    getValidChartGranularityModes,
    type ChartGranularityMode,
} from '@/components/common/charts/timeBuckets'
import { useActblueQueries } from '@/queries'
import { inReportingZone, parseErrorMessage } from '@/util'
import { usePaginatedSearch } from '@/util/hooks'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { zActBlueDonationPacket } from 'pv-contracts/data'
import { SortDirection } from 'pv-contracts/requests'
import type { MembershipSearchRequest } from 'pv-contracts/requests'
import { zMembershipsResponsePacket } from 'pv-contracts/responses'
import { useEffect, useMemo, useState } from 'react'

type ChartBarDisplayMode = 'grouped' | 'stacked'

const membershipCountSearch: MembershipSearchRequest = {
    limit: 1,
    isMember: true,
}

function loadErrorMessage(
    message: string,
    query: { isError: boolean; error: unknown }
): string | null {
    return query.isError
        ? `${message}: ${parseErrorMessage(query.error)}`
        : null
}

// Data kept from the previous range belongs to a different period, so treat
// it as still loading instead of showing it as the new range's numbers.
function isLoadingFreshData(query: {
    isError: boolean
    isPending: boolean
    isPlaceholderData: boolean
}): boolean {
    return !query.isError && (query.isPending || query.isPlaceholderData)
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

function isChartViewOverrideActive(
    override: { start: Date; end: Date } | null,
    selectedStart: Date | null | undefined,
    selectedEnd: Date | null | undefined
): boolean {
    if (!override) return false
    return (
        override.start.getTime() !== (selectedStart?.getTime() ?? NaN) ||
        override.end.getTime() !== (selectedEnd?.getTime() ?? NaN)
    )
}

export function useFundraisingDashboardController() {
    const actblueQueries = useActblueQueries()

    const [startDate, setStartDate] = useState(() => getPresetRange('Today')[0])
    const [endDate, setEndDate] = useState(() => getPresetRange('Today')[1])
    const [committedPreset, setCommittedPreset] = useState<Preset | null>(
        'Today'
    )
    const [draftPreset, setDraftPreset] = useState<Preset | null>('Today')

    const [draftStartDate, setDraftStartDate] = useState(startDate)
    const [draftEndDate, setDraftEndDate] = useState(endDate)

    const [smoothLine, setSmoothLine] = useState(true)
    const [showAreaFill, setShowAreaFill] = useState(true)
    const [showDonationsLine, setShowDonationsLine] = useState(true)
    const [chartBarDisplayMode, setChartBarDisplayMode] =
        useState<ChartBarDisplayMode>('grouped')
    const [zoomEnabled, setZoomEnabled] = useState(true)
    const [showFullXToDateSpan, setShowFullXToDateSpan] = useState(false)
    const [granularityMode, setGranularityMode] =
        useState<ChartGranularityMode>('auto')
    const [chartViewOverrideRange, setChartViewOverrideRange] = useState<{
        start: Date
        end: Date
    } | null>(null)

    const isAllTime = !startDate && !endDate

    const statsQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/stats',
            startDate ?? null,
            endDate ?? null,
        ],
        queryFn: ({ signal }) =>
            actblueQueries.getFundraisingStats({
                startDate: startDate?.toISOString(),
                endDate: endDate?.toISOString(),
                signal,
            }),
        placeholderData: keepPreviousData,
        enabled: actblueQueries.ready,
    })

    const previousPeriodRange = useMemo(
        () => getComparisonRange(committedPreset, startDate, endDate),
        [startDate, endDate, committedPreset]
    )
    const comparisonLabel = formatComparisonLabel(previousPeriodRange)

    const previousPeriodStatsQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/stats',
            'previous-period',
            previousPeriodRange?.start ?? null,
            previousPeriodRange?.end ?? null,
        ],
        queryFn: ({ signal }) => {
            if (!previousPeriodRange) {
                throw new Error('Missing previous period range')
            }
            return actblueQueries.getFundraisingStats({
                startDate: previousPeriodRange.start.toISOString(),
                endDate: previousPeriodRange.end.toISOString(),
                signal,
            })
        },
        placeholderData: keepPreviousData,
        enabled: actblueQueries.ready && previousPeriodRange != null,
    })

    const allTimeStatsQuery = useQuery({
        queryKey: ['/actblue/fundraising/stats', 'all-time-cards'],
        queryFn: ({ signal }) => actblueQueries.getFundraisingStats({ signal }),
        enabled: actblueQueries.ready,
    })

    const membershipCountQuery = usePaginatedSearch(
        '/actblue/memberships',
        zMembershipsResponsePacket,
        { search: membershipCountSearch }
    ).query

    const contributionCountQuery = usePaginatedSearch(
        '/actblue/contributions',
        zActBlueDonationPacket,
        { search: { limit: 0 } }
    ).query

    const earliestContributionQuery = useQuery({
        queryKey: ['/actblue/contributions', 'earliest'],
        queryFn: ({ signal }) =>
            actblueQueries.getContributions({
                search: {
                    page: 0,
                    limit: 1,
                    sortField: 'paidAt',
                    sort: SortDirection.ASC,
                },
                signal,
            }),
        enabled: actblueQueries.ready,
        staleTime: 5 * 60_000,
    })

    const allTimeFirst = useMemo(() => {
        const first = earliestContributionQuery.data?.data?.[0]?.paidAt
        if (!first) return undefined
        const d = first instanceof Date ? first : inReportingZone(first)
        return Number.isNaN(d.getTime()) ? undefined : d
    }, [earliestContributionQuery.data])

    const recurringPct = useMemo(() => {
        if (!statsQuery.data) return null
        return getPercentage(
            statsQuery.data.recurringDollarsRaised,
            statsQuery.data.totalDollarsRaised
        )
    }, [statsQuery.data])

    const oneTimePct = useMemo(() => {
        if (!statsQuery.data) return null
        return getPercentage(
            statsQuery.data.oneTimeDollarsRaised,
            statsQuery.data.totalDollarsRaised
        )
    }, [statsQuery.data])

    const recurringComparison = useMemo(
        () =>
            buildPeriodComparison(
                startDate && endDate && { start: startDate, end: endDate },
                previousPeriodRange,
                statsQuery.data?.recurringDollarsRaised,
                previousPeriodStatsQuery.data?.recurringDollarsRaised
            ),
        [
            startDate,
            endDate,
            previousPeriodRange,
            statsQuery.data,
            previousPeriodStatsQuery.data,
        ]
    )
    const recurringDollarsChange = getComparisonChange(recurringComparison)

    const selectedChartStartDate = startDate
    const selectedChartBaseEndDate = endDate

    const selectedChartEndDate = useMemo(() => {
        if (!showFullXToDateSpan) return selectedChartBaseEndDate
        if (!isXToDatePreset(committedPreset)) return selectedChartBaseEndDate
        return getExtendedEndForXToDatePreset(
            committedPreset,
            selectedChartStartDate,
            selectedChartBaseEndDate
        )
    }, [
        showFullXToDateSpan,
        committedPreset,
        selectedChartStartDate,
        selectedChartBaseEndDate,
    ])

    const chartViewStartDate = chartViewOverrideRange?.start ?? startDate
    const chartViewBaseEndDate = chartViewOverrideRange?.end ?? endDate

    const chartEndDate = useMemo(() => {
        if (chartViewOverrideRange) return chartViewBaseEndDate
        if (!showFullXToDateSpan) return chartViewBaseEndDate
        if (!isXToDatePreset(committedPreset)) return chartViewBaseEndDate
        return getExtendedEndForXToDatePreset(
            committedPreset,
            chartViewStartDate,
            chartViewBaseEndDate
        )
    }, [
        chartViewOverrideRange,
        chartViewBaseEndDate,
        showFullXToDateSpan,
        committedPreset,
        chartViewStartDate,
    ])

    const validGranularityModes = useMemo(
        () => getValidChartGranularityModes(chartViewStartDate, chartEndDate),
        [chartViewStartDate, chartEndDate]
    )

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

    useEffect(() => {
        setChartViewOverrideRange(null)
    }, [startDate, endDate, committedPreset])

    useEffect(() => {
        if (!zoomEnabled) {
            setChartViewOverrideRange(null)
        }
    }, [zoomEnabled])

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

    const chartLoadError = loadErrorMessage(
        "The chart couldn't load",
        chartQuery
    )
    const retryChart = () => void chartQuery.refetch()
    const chartLoading = isLoadingFreshData(chartQuery)
    const totalsLoading = isLoadingFreshData(statsQuery)

    const statsLoadError = loadErrorMessage(
        "Couldn't load fundraising totals",
        statsQuery
    )
    const retryStats = () => void statsQuery.refetch()

    useEffect(() => {
        if (!validGranularityModes.includes(granularityMode)) {
            setGranularityMode('auto')
        }
    }, [validGranularityModes, granularityMode])

    const selectedRangeLabel = useMemo(
        () => getSelectedRangeLabel(committedPreset, startDate, endDate),
        [committedPreset, startDate, endDate]
    )

    const raisedKickerLabel = useMemo(
        () => getRaisedKickerLabel(committedPreset, startDate, endDate),
        [committedPreset, startDate, endDate]
    )

    const hasValidDraft = Boolean(draftStartDate && draftEndDate)
    const isAwaitingDraftEndDate = Boolean(draftStartDate && !draftEndDate)
    const isDraftUnchanged =
        draftStartDate === startDate &&
        draftEndDate === endDate &&
        draftPreset === committedPreset
    const canApplyCustomRange = hasValidDraft && !isDraftUnchanged

    const isXToDateSpanOptionRelevant = isXToDatePreset(committedPreset)

    const applyChartViewOverrideRange = (range: { start: Date; end: Date }) => {
        const selectedStart = selectedChartStartDate
        const selectedEnd = selectedChartEndDate

        if (
            selectedStart &&
            selectedEnd &&
            range.start.getTime() === selectedStart.getTime() &&
            range.end.getTime() === selectedEnd.getTime()
        ) {
            setChartViewOverrideRange(null)
            return
        }

        if (selectedStart && selectedEnd) {
            const oneDayMs = 24 * 60 * 60 * 1000
            const selectedInclusiveMs =
                selectedEnd.getTime() - selectedStart.getTime() + 1000
            const selectedIsOneDayWindow =
                Number.isFinite(selectedInclusiveMs) &&
                selectedInclusiveMs >= oneDayMs &&
                selectedInclusiveMs < oneDayMs * 2

            if (
                selectedIsOneDayWindow &&
                isSameLocalDay(range.start, selectedStart) &&
                isSameLocalDay(range.end, selectedEnd)
            ) {
                setChartViewOverrideRange(null)
                return
            }
        }

        setChartViewOverrideRange(range)
    }

    const chartViewOverrideActive = isChartViewOverrideActive(
        chartViewOverrideRange,
        selectedChartStartDate,
        selectedChartEndDate
    )

    const resetChartViewToSelectedRange = () => {
        setChartViewOverrideRange(null)
    }

    return {
        isAllTime,
        startDate,
        endDate,
        committedPreset,
        draftPreset,
        draftStartDate,
        draftEndDate,
        smoothLine,
        showAreaFill,
        showDonationsLine,
        chartBarDisplayMode,
        zoomEnabled,
        showFullXToDateSpan,
        granularityMode,
        selectedRangeLabel,
        raisedKickerLabel,
        recurringPct,
        oneTimePct,
        recurringDollarsChange,
        recurringComparison,
        comparisonLabel,
        validGranularityModes,
        chartPoints,
        chartLoadError,
        chartLoading,
        totalsLoading,
        retryChart,
        statsLoadError,
        retryStats,
        chartViewOverrideActive,
        allTimeFirst,
        isXToDateSpanOptionRelevant,
        hasValidDraft,
        isAwaitingDraftEndDate,
        canApplyCustomRange,
        statsQuery,
        allTimeStatsQuery,
        membershipCountQuery,
        contributionCountQuery,
        setStartDate,
        setEndDate,
        setCommittedPreset,
        setDraftPreset,
        setDraftStartDate,
        setDraftEndDate,
        setSmoothLine,
        setShowAreaFill,
        setShowDonationsLine,
        setChartBarDisplayMode,
        setZoomEnabled,
        setShowFullXToDateSpan,
        setGranularityMode,
        applyChartViewOverrideRange,
        resetChartViewToSelectedRange,
    }
}
