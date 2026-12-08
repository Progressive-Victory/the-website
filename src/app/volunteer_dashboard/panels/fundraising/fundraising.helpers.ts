'use client'

import type {
    DateRangeValue,
    DropdownMenuDateRangeProps,
} from '@/components/common/dropdown'
import { useActblueQueries } from '@/queries'
import {
    buildPeriodComparison,
    DATE_PRESET_OPTIONS,
    endOfDay,
    formatComparisonLabel,
    formatCount,
    formatRangeDate,
    getComparisonChange,
    getComparisonRange,
    getDateRangeKind,
    getPercentage,
    getPickerRange,
    getPresetRange,
    getSelectedRangeLabel,
    inferPresetFromRange,
    inReportingZone,
    isLoadingFreshData,
    isXToDatePreset,
    loadErrorMessage,
    startOfDay,
    toBrowserWallClock,
    type DatePreset,
} from '@/util'
import { usePaginatedSearch } from '@/util/hooks'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { zActBlueDonationPacket } from 'pv-contracts/data'
import {
    MAX_FUNDRAISING_FORMS_LIMIT,
    SortDirection,
    type MembershipSearchRequest,
} from 'pv-contracts/requests'
import { zMembershipsResponsePacket } from 'pv-contracts/responses'
import { createContext, useContext, useMemo, useState } from 'react'

const MEMBERSHIP_COUNT_SEARCH: MembershipSearchRequest = {
    limit: 1,
    isMember: true,
}

export type FundraisingDateRange = ReturnType<typeof useFundraisingDateRange>

export type FundraisingFilters = ReturnType<typeof useFundraisingFiltersState>

interface FundraisingStatsRange {
    startDate: Date | null
    endDate: Date | null
    committedPreset: DatePreset | null
    /** Contribution forms to include; empty for all forms. */
    forms: string[]
}

export function formatDonationCountLabel(value?: number) {
    return `${formatCount(value)} ${value === 1 ? 'donation' : 'donations'}`
}

export function getRaisedKickerLabel(
    committedPreset: DatePreset | null,
    startDate: Date | null,
    endDate: Date | null
) {
    const kind = getDateRangeKind(committedPreset, startDate, endDate)
    switch (kind) {
        case 'preset':
            return `Total Raised ${committedPreset!}`
        case 'both':
            return `Total Raised ${formatRangeDate(startDate!)} - ${formatRangeDate(endDate!)}`
        case 'from':
            return `Total Raised From ${formatRangeDate(startDate!)}`
        case 'until':
            return `Total Raised Until ${formatRangeDate(endDate!)}`
        case 'all':
            return 'Total Raised All Time'
        default: {
            const _exhaustive: never = kind
            return _exhaustive
        }
    }
}

/** DropdownMenuDateRange props for a range, with dates in the reporting zone. */
export function getDateRangeMenuProps(
    range: FundraisingDateRange,
    allTimeFirst?: Date
): DropdownMenuDateRangeProps<DatePreset> {
    return {
        value: {
            start: range.startDate,
            end: range.endDate,
            preset: range.committedPreset,
        },
        presets: DATE_PRESET_OPTIONS,
        onApply: range.applyRange,
        getCalendarRange: (draft) =>
            getPickerRange(draft.preset, draft.start, draft.end, allTimeFirst),
        inferPreset: (start, end) =>
            inferPresetFromRange(start, end, allTimeFirst),
        toCalendarDate: toBrowserWallClock,
        fromCalendarStart: startOfDay,
        fromCalendarEnd: endOfDay,
    }
}

export const FundraisingFiltersContext =
    createContext<FundraisingFilters | null>(null)

/** The applied date range: a preset or custom dates. */
export function useFundraisingDateRange() {
    const [startDate, setStartDate] = useState(() => getPresetRange('Today')[0])
    const [endDate, setEndDate] = useState(() => getPresetRange('Today')[1])
    const [committedPreset, setCommittedPreset] = useState<DatePreset | null>(
        'Today'
    )

    const selectedRangeLabel = useMemo(
        () => getSelectedRangeLabel(committedPreset, startDate, endDate),
        [committedPreset, startDate, endDate]
    )

    const raisedKickerLabel = useMemo(
        () => getRaisedKickerLabel(committedPreset, startDate, endDate),
        [committedPreset, startDate, endDate]
    )

    const applyRange = ({ start, end, preset }: DateRangeValue<DatePreset>) => {
        setStartDate(start)
        setEndDate(end)
        setCommittedPreset(preset)
    }

    return {
        startDate,
        endDate,
        committedPreset,
        isAllTime: !startDate && !endDate,
        selectedRangeLabel,
        raisedKickerLabel,
        isXToDateSpanOptionRelevant: isXToDatePreset(committedPreset),
        applyRange,
    }
}

/** The date of the first contribution, so All Time can show a real start. */
export function useAllTimeFirst() {
    const actblueQueries = useActblueQueries()

    const earliestContributionQuery = useQuery({
        queryKey: ['/actblue/contributions', 'earliest'],
        queryFn: ({ signal }) =>
            actblueQueries.getContributions({
                search: {
                    page: 0,
                    limit: 1,
                    sortField: 'paid_at',
                    sort: SortDirection.ASC,
                },
                signal,
            }),
        enabled: actblueQueries.ready,
        staleTime: 5 * 60_000,
    })

    return useMemo(() => {
        const first = earliestContributionQuery.data?.data?.[0]?.paidAt
        if (!first) return undefined
        const d = first instanceof Date ? first : inReportingZone(first)
        return Number.isNaN(d.getTime()) ? undefined : d
    }, [earliestContributionQuery.data])
}

/** The date range and forms a fundraising dashboard's widgets share. */
export function useFundraisingFiltersState() {
    const dateRange = useFundraisingDateRange()
    const [selectedForms, setSelectedForms] = useState<string[]>([])
    const allTimeFirst = useAllTimeFirst()

    return { ...dateRange, selectedForms, setSelectedForms, allTimeFirst }
}

/** The surrounding dashboard's filters, or the widget's own outside one. */
export function useFundraisingFilters() {
    const own = useFundraisingFiltersState()
    return useContext(FundraisingFiltersContext) ?? own
}

/** Totals for the selected range and the period it's compared with. */
export function useFundraisingStats({
    startDate,
    endDate,
    committedPreset,
    forms,
}: FundraisingStatsRange) {
    const formsFilter = forms.length > 0 ? forms : undefined

    const actblueQueries = useActblueQueries()

    const statsQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/stats',
            startDate ?? null,
            endDate ?? null,
            forms,
        ],
        queryFn: ({ signal }) =>
            actblueQueries.getFundraisingStats({
                startDate: startDate?.toISOString(),
                endDate: endDate?.toISOString(),
                forms: formsFilter,
                signal,
            }),
        placeholderData: keepPreviousData,
        enabled: actblueQueries.ready,
    })

    const previousPeriodRange = useMemo(
        () => getComparisonRange(committedPreset, startDate, endDate),
        [startDate, endDate, committedPreset]
    )

    const previousPeriodStatsQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/stats',
            'previous-period',
            previousPeriodRange?.start ?? null,
            previousPeriodRange?.end ?? null,
            forms,
        ],
        queryFn: ({ signal }) => {
            if (!previousPeriodRange) {
                throw new Error('Missing previous period range')
            }
            return actblueQueries.getFundraisingStats({
                startDate: previousPeriodRange.start.toISOString(),
                endDate: previousPeriodRange.end.toISOString(),
                forms: formsFilter,
                signal,
            })
        },
        placeholderData: keepPreviousData,
        enabled: actblueQueries.ready && previousPeriodRange != null,
    })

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

    return {
        statsQuery,
        recurringPct,
        oneTimePct,
        recurringComparison,
        recurringDollarsChange: getComparisonChange(recurringComparison),
        comparisonLabel: formatComparisonLabel(previousPeriodRange),
        totalsLoading: isLoadingFreshData(statsQuery),
        statsLoadError: loadErrorMessage(
            "Couldn't load fundraising totals",
            statsQuery
        ),
        retryStats: () => void statsQuery.refetch(),
    }
}

/** All-time donor, contribution and membership counts, e.g. for nav badges. */
export function useFundraisingCounts() {
    const actblueQueries = useActblueQueries()

    const allTimeStatsQuery = useQuery({
        queryKey: ['/actblue/fundraising/stats', 'all-time-cards'],
        queryFn: ({ signal }) => actblueQueries.getFundraisingStats({ signal }),
        enabled: actblueQueries.ready,
    })

    const membershipCountQuery = usePaginatedSearch(
        '/actblue/memberships',
        zMembershipsResponsePacket,
        { search: MEMBERSHIP_COUNT_SEARCH }
    ).query

    const contributionCountQuery = usePaginatedSearch(
        '/actblue/contributions',
        zActBlueDonationPacket,
        { search: { limit: 0 } }
    ).query

    return {
        donorCount: allTimeStatsQuery.data?.totalDonorCount,
        contributionCount: contributionCountQuery.data?.count,
        membershipCount: membershipCountQuery.data?.count,
    }
}

/**
 * Forms with donations in the selected range, most raised first, for the
 * form filter. Selected forms stay listed (at the end) so they can be
 * unchecked after the range changes.
 */
export function useChartFormOptions(
    startDate: Date | null,
    endDate: Date | null,
    selected: string[]
) {
    const actblueQueries = useActblueQueries()

    const formsQuery = useQuery({
        queryKey: [
            '/actblue/fundraising/forms',
            'chart-options',
            startDate ?? null,
            endDate ?? null,
        ],
        queryFn: ({ signal }) =>
            actblueQueries.getFundraisingForms({
                startDate: startDate?.toISOString(),
                endDate: endDate?.toISOString(),
                limit: MAX_FUNDRAISING_FORMS_LIMIT,
                signal,
            }),
        enabled: actblueQueries.ready,
        staleTime: 60_000,
        placeholderData: keepPreviousData,
    })

    return useMemo(() => {
        const inRange = (formsQuery.data ?? []).map(({ form }) => form)
        const missing = selected.filter((form) => !inRange.includes(form))
        return [...inRange, ...missing]
    }, [formsQuery.data, selected])
}
