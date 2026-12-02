import {
    endOfDay,
    formatRangeDate,
    getPresetRange,
    startOfDay,
} from '@/app/volunteer_dashboard/panels/fundraising/fundraising.helpers'
import { buildChartBuckets } from '@/components/common/charts/timeBuckets'
import {
    inReportingZone,
    reportingDate,
    toBrowserWallClock,
} from '@/util/reportingTime'
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest'

// A viewer in another time zone, at 10pm Dec 2 Pacific (1am Dec 3 Eastern).
const NOW = new Date('2026-12-03T06:00:00Z')
const originalTimeZone = process.env.TZ

beforeAll(() => {
    process.env.TZ = 'America/Los_Angeles'
})
afterAll(() => {
    process.env.TZ = originalTimeZone
})
afterEach(() => {
    vi.useRealTimers()
})

describe('reporting time zone', () => {
    it('builds dates in Eastern time regardless of the browser', () => {
        expect(reportingDate(2026, 11, 2).toISOString()).toBe(
            '2026-12-02T00:00:00.000-05:00'
        )
        expect(inReportingZone(NOW).getDate()).toBe(3)
    })

    it('uses the Eastern day for "Today"', () => {
        vi.useFakeTimers()
        vi.setSystemTime(NOW)

        const [start, end] = getPresetRange('Today')
        expect(start?.getTime()).toBe(Date.parse('2026-12-03T05:00:00Z'))
        expect(end?.getTime()).toBe(Date.parse('2026-12-04T04:59:59Z'))
    })

    it('builds chart bars on Eastern hours and labels them in Eastern time', () => {
        const day = reportingDate(2026, 11, 3)
        const buckets = buildChartBuckets(startOfDay(day), endOfDay(day))

        expect(buckets).toHaveLength(24)
        expect(buckets[0].start.getTime()).toBe(
            Date.parse('2026-12-03T05:00:00Z')
        )
        expect(buckets[0].label).toMatch(/^12\/3\/2026, 12\sAM$/)
        expect(formatRangeDate(day)).toBe('Dec 3, 2026')
    })

    it('keeps the picked calendar day through the browser-zone date picker', () => {
        const day = reportingDate(2026, 11, 2)
        const shownInPicker = toBrowserWallClock(day)

        expect(shownInPicker.getDate()).toBe(2)
        expect(startOfDay(shownInPicker).getTime()).toBe(day.getTime())
    })
})
