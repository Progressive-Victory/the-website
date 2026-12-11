import {
    buildChartBuckets,
    getValidChartGranularityModes,
    type ChartBucket,
    type ChartGranularityMode,
} from './timeBuckets'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// The agreed reporting time zone, and the one with DST edge cases to check.
const originalTimeZone = process.env.TZ
beforeAll(() => {
    process.env.TZ = 'America/New_York'
})
afterAll(() => {
    process.env.TZ = originalTimeZone
})

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) =>
    new Date(y, m - 1, d, h, min, s)
const endOf = (y: number, m: number, d: number) => at(y, m, d, 23, 59, 59)

const build = (
    start: Date,
    end: Date,
    mode: ChartGranularityMode = 'auto'
): ChartBucket[] => buildChartBuckets(start, end, null, mode)

/**
 * The timeseries API requires buckets in order without overlaps; gaps would
 * silently drop donations from the chart.
 */
function expectContiguous(
    buckets: ChartBucket[],
    start: Date,
    end: Date,
    { allowLimitedStart = false } = {}
) {
    expect(buckets.length).toBeGreaterThan(0)
    expect(buckets.length).toBeLessThanOrEqual(400)
    if (allowLimitedStart) {
        expect(buckets[0].start.getTime()).toBeGreaterThanOrEqual(
            start.getTime()
        )
    } else {
        expect(buckets[0].start).toEqual(start)
    }
    expect(buckets.at(-1)!.end).toEqual(end)
    for (let i = 0; i < buckets.length; i += 1) {
        const bucket = buckets[i]
        expect(bucket.start.getTime()).toBeLessThanOrEqual(bucket.end.getTime())
        if (i > 0) {
            expect(bucket.start.getTime() - buckets[i - 1].end.getTime()).toBe(
                1000
            )
        }
    }
    expect(new Set(buckets.map((b) => b.key)).size).toBe(buckets.length)
}

describe('buildChartBuckets', () => {
    it('splits a single day into hours', () => {
        const buckets = build(at(2026, 12, 2), endOf(2026, 12, 2))
        expect(buckets).toHaveLength(24)
        expect(buckets.every((b) => b.granularity === 'hour')).toBe(true)
        expectContiguous(buckets, at(2026, 12, 2), endOf(2026, 12, 2))
    })

    it('covers the spring DST day with 23 hours and no overlap', () => {
        const buckets = build(at(2026, 3, 8), endOf(2026, 3, 8))
        expect(buckets).toHaveLength(23)
        expectContiguous(buckets, at(2026, 3, 8), endOf(2026, 3, 8))
    })

    it('covers the fall DST day with 25 hours and no gap', () => {
        const buckets = build(at(2026, 11, 1), endOf(2026, 11, 1))
        expect(buckets).toHaveLength(25)
        expectContiguous(buckets, at(2026, 11, 1), endOf(2026, 11, 1))
    })

    it('uses days for ranges up to 90 days', () => {
        const buckets = build(at(2026, 11, 1), endOf(2026, 11, 30))
        expect(buckets).toHaveLength(30)
        expect(buckets[0]).toMatchObject({ granularity: 'day', label: '11/1' })
        expectContiguous(buckets, at(2026, 11, 1), endOf(2026, 11, 30))
    })

    it('uses months for longer ranges, clipped to the range', () => {
        const buckets = build(at(2026, 1, 15), endOf(2026, 12, 2))
        expect(buckets.map((b) => b.label)).toEqual([
            'Jan',
            'Feb',
            'Mar',
            'Apr',
            'May',
            'Jun',
            'Jul',
            'Aug',
            'Sep',
            'Oct',
            'Nov',
            'Dec',
        ])
        expectContiguous(buckets, at(2026, 1, 15), endOf(2026, 12, 2))
    })

    it('uses years for ranges over five years', () => {
        const buckets = build(at(2019, 6, 1), endOf(2026, 12, 2))
        expect(buckets.map((b) => b.label)).toEqual([
            '2019',
            '2020',
            '2021',
            '2022',
            '2023',
            '2024',
            '2025',
            '2026',
        ])
        expectContiguous(buckets, at(2019, 6, 1), endOf(2026, 12, 2))
    })

    it('groups weeks in 7-day steps from the range start', () => {
        const buckets = build(at(2026, 11, 1), endOf(2026, 11, 10), 'week')
        expect(buckets.map((b) => [b.start, b.end])).toEqual([
            [at(2026, 11, 1), endOf(2026, 11, 7)],
            [at(2026, 11, 8), endOf(2026, 11, 10)],
        ])
    })

    it('labels quarters', () => {
        const buckets = build(at(2026, 1, 1), endOf(2026, 12, 31), 'quarter')
        expect(buckets.map((b) => b.label)).toEqual(['Q1', 'Q2', 'Q3', 'Q4'])
        expectContiguous(buckets, at(2026, 1, 1), endOf(2026, 12, 31))
    })

    it('keeps the most recent days when over the daily limit', () => {
        const buckets = build(at(2025, 1, 1), endOf(2026, 12, 2), 'day')
        expect(buckets).toHaveLength(365)
        expect(buckets.at(-1)!.end).toEqual(endOf(2026, 12, 2))
    })

    it('starts all time at the month of the first donation', () => {
        vi.useFakeTimers()
        vi.setSystemTime(at(2026, 12, 2, 15))
        const buckets = buildChartBuckets(null, null, at(2025, 8, 20), 'auto')
        vi.useRealTimers()

        expect(buckets[0].start).toEqual(at(2025, 8, 1))
        expect(buckets.at(-1)!.end).toEqual(endOf(2026, 12, 2))
    })

    it('always produces buckets the timeseries API accepts', () => {
        const ranges: [Date, Date][] = [
            [at(2026, 3, 2), endOf(2026, 3, 8)],
            [at(2026, 10, 26), endOf(2026, 11, 3)],
            [at(2026, 1, 1), endOf(2026, 12, 2)],
            [at(2023, 8, 1), endOf(2026, 12, 2)],
        ]
        for (const [start, end] of ranges) {
            for (const mode of getValidChartGranularityModes(start, end)) {
                // Bar limits keep only the most recent bars on long ranges.
                expectContiguous(build(start, end, mode), start, end, {
                    allowLimitedStart: true,
                })
            }
        }
    })
})

describe('getValidChartGranularityModes', () => {
    it('offers sizes that fit the range length', () => {
        expect(
            getValidChartGranularityModes(at(2026, 12, 2), endOf(2026, 12, 2))
        ).toEqual(['auto', 'day', 'hour'])
        expect(
            getValidChartGranularityModes(at(2026, 1, 1), endOf(2026, 12, 31))
        ).toEqual(['auto', 'day', 'week', 'month', 'quarter', 'year'])
    })
})
