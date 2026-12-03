import {
    getExtendedEndForXToDatePreset,
    getResolvedPresetRange,
    isXToDatePreset,
    type Preset,
} from './fundraising.helpers'
import {
    buildChartBuckets,
    getValidChartGranularityModes,
    type ChartGranularityMode,
} from '@/components/common/charts/timeBuckets'
import { useEffect, useMemo, useState } from 'react'

interface DateRange {
    start: Date
    end: Date
}

interface FundraisingChartViewOptions {
    startDate: Date | null
    endDate: Date | null
    committedPreset: Preset | null
    showFullXToDateSpan: boolean
    zoomEnabled: boolean
    allTimeFirst: Date | undefined
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000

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
    committedPreset: Preset | null,
    start: Date | null,
    end: Date | null,
    showFullXToDateSpan: boolean
): Date | null {
    if (!showFullXToDateSpan || !isXToDatePreset(committedPreset)) return end
    return getExtendedEndForXToDatePreset(committedPreset, start, end)
}

/**
 * Which part of the timeline the chart shows (the selected range, or a range
 * zoomed into on the chart) and how it's split into bars.
 */
export function useFundraisingChartView({
    startDate,
    endDate,
    committedPreset,
    showFullXToDateSpan,
    zoomEnabled,
    allTimeFirst,
}: FundraisingChartViewOptions) {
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

    useEffect(() => {
        setChartViewOverrideRange(null)
    }, [startDate, endDate, committedPreset])

    useEffect(() => {
        if (!zoomEnabled) {
            setChartViewOverrideRange(null)
        }
    }, [zoomEnabled])

    useEffect(() => {
        if (!validGranularityModes.includes(granularityMode)) {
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
