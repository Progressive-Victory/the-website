import {
    buildPeriodComparison,
    formatComparisonLabel,
    getComparisonChange,
    getComparisonRange,
    getPercentage,
    type Preset,
} from './fundraising.helpers'
import { isLoadingFreshData, loadErrorMessage } from './queryStatus'
import { useActblueQueries } from '@/queries'
import { inReportingZone } from '@/util'
import { usePaginatedSearch } from '@/util/hooks'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { zActBlueDonationPacket } from 'pv-contracts/data'
import { SortDirection } from 'pv-contracts/requests'
import type { MembershipSearchRequest } from 'pv-contracts/requests'
import { zMembershipsResponsePacket } from 'pv-contracts/responses'
import { useMemo } from 'react'

const membershipCountSearch: MembershipSearchRequest = {
    limit: 1,
    isMember: true,
}

interface FundraisingStatsRange {
    startDate: Date | null
    endDate: Date | null
    committedPreset: Preset | null
}

/**
 * Totals for the selected range, the period it's compared with, all time,
 * and the counts and first-donation date shown around the panel.
 */
export function useFundraisingStats({
    startDate,
    endDate,
    committedPreset,
}: FundraisingStatsRange) {
    const actblueQueries = useActblueQueries()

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
                    sortField: 'paid_at',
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

    return {
        statsQuery,
        allTimeStatsQuery,
        membershipCountQuery,
        contributionCountQuery,
        allTimeFirst,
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
