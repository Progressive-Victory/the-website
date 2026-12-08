import { endOfDay } from '../fundraising.helpers'
import { useFundraisingChartView } from '../useFundraisingChartView'
import { useFundraisingDateRange } from '../useFundraisingDateRange'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h)

type ChartViewOptions = Parameters<typeof useFundraisingChartView>[0]

const yearStart = at(2026, 1, 1)
const yearEnd = endOfDay(at(2026, 12, 31))

const yearRange: ChartViewOptions = {
    startDate: yearStart,
    endDate: yearEnd,
    committedPreset: null,
    showFullXToDateSpan: false,
    zoomEnabled: true,
    allTimeFirst: undefined,
}

function renderChartView(options: ChartViewOptions = yearRange) {
    return renderHook((props) => useFundraisingChartView(props), {
        initialProps: options,
    })
}

describe('useFundraisingChartView', () => {
    it('zooms into a range and resets back to the selected range', () => {
        const { result } = renderChartView()

        act(() =>
            result.current.applyChartViewOverrideRange({
                start: at(2026, 3, 1),
                end: endOfDay(at(2026, 3, 31)),
            })
        )
        expect(result.current.chartViewOverrideActive).toBe(true)
        expect(result.current.chartBuckets[0].start).toEqual(at(2026, 3, 1))

        act(() => result.current.resetChartViewToSelectedRange())
        expect(result.current.chartViewOverrideActive).toBe(false)
        expect(result.current.chartBuckets[0].start).toEqual(at(2026, 1, 1))
    })

    it('treats zooming to the whole selected range as no zoom', () => {
        const { result } = renderChartView()

        act(() =>
            result.current.applyChartViewOverrideRange({
                start: yearStart,
                end: yearEnd,
            })
        )
        expect(result.current.chartViewOverrideActive).toBe(false)
    })

    it('clears the zoom when the range changes or zoom is turned off', () => {
        const { result, rerender } = renderChartView()
        const zoomIntoMarch = () =>
            act(() =>
                result.current.applyChartViewOverrideRange({
                    start: at(2026, 3, 1),
                    end: endOfDay(at(2026, 3, 31)),
                })
            )

        zoomIntoMarch()
        rerender({ ...yearRange, startDate: at(2026, 2, 1) })
        expect(result.current.chartViewOverrideActive).toBe(false)

        zoomIntoMarch()
        rerender({
            ...yearRange,
            startDate: at(2026, 2, 1),
            zoomEnabled: false,
        })
        expect(result.current.chartViewOverrideActive).toBe(false)
    })

    it('falls back to auto when the bar size no longer fits the range', () => {
        const { result, rerender } = renderChartView()

        act(() => result.current.setGranularityMode('year'))
        expect(result.current.granularityMode).toBe('year')

        rerender({
            ...yearRange,
            startDate: at(2026, 3, 1),
            endDate: endOfDay(at(2026, 3, 2)),
        })
        expect(result.current.granularityMode).toBe('auto')
    })
})

describe('useFundraisingDateRange', () => {
    it('applies a picked range and labels it', () => {
        const { result } = renderHook(() => useFundraisingDateRange())
        expect(result.current.selectedRangeLabel).toBe('Today')

        act(() =>
            result.current.applyRange({
                start: null,
                end: null,
                preset: 'All Time',
            })
        )
        expect(result.current.isAllTime).toBe(true)
        expect(result.current.selectedRangeLabel).toBe('All Time')
    })
})

describe('All Time', () => {
    it('charts from the first donation with sizes that fit that span', () => {
        const { result } = renderChartView({
            ...yearRange,
            startDate: null,
            endDate: null,
            committedPreset: 'All Time',
            allTimeFirst: at(2022, 10, 14),
        })

        expect(result.current.chartBuckets[0].start).toEqual(at(2022, 10, 1))
        expect(result.current.validGranularityModes).toEqual(
            expect.arrayContaining(['month', 'quarter', 'year'])
        )
    })
})
