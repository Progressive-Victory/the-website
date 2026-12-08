import {
    buildPeriodComparison,
    endOfDay,
    formatComparisonLabel,
    formatTimeAgo,
    getComparisonChange,
    getComparisonRange,
    getRaisedKickerLabel,
    startOfDay,
} from '../fundraising.helpers'
import { describe, expect, it } from 'vitest'

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) =>
    new Date(y, m - 1, d, h, min, s)

describe('getComparisonRange', () => {
    it('compares today with the same day last month', () => {
        const today = at(2026, 12, 2)
        expect(
            getComparisonRange('Today', startOfDay(today), endOfDay(today))
        ).toEqual({
            start: at(2026, 11, 2),
            end: at(2026, 11, 2, 23, 59, 59),
        })
    })

    it('compares today on a month end with the previous month end', () => {
        const today = at(2026, 3, 31)
        expect(
            getComparisonRange('Today', startOfDay(today), endOfDay(today))
        ).toEqual({
            start: at(2026, 2, 28),
            end: at(2026, 2, 28, 23, 59, 59),
        })
    })

    it('compares yesterday with the same day last month', () => {
        const yesterday = at(2026, 12, 1)
        expect(
            getComparisonRange(
                'Yesterday',
                startOfDay(yesterday),
                endOfDay(yesterday)
            )
        ).toEqual({
            start: at(2026, 11, 1),
            end: at(2026, 11, 1, 23, 59, 59),
        })
    })

    it('compares the last 7 days with the 7 days ending a month earlier', () => {
        expect(
            getComparisonRange(
                'Last 7 Days',
                at(2026, 11, 26),
                endOfDay(at(2026, 12, 2))
            )
        ).toEqual({
            start: at(2026, 10, 27),
            end: at(2026, 11, 2, 23, 59, 59),
        })
        expect(
            getComparisonRange(
                'Last 7 Days',
                at(2026, 2, 25),
                endOfDay(at(2026, 3, 3))
            )
        ).toEqual({
            start: at(2026, 1, 28),
            end: at(2026, 2, 3, 23, 59, 59),
        })
    })

    it('compares week to date with the same weekdays one month earlier', () => {
        expect(
            getComparisonRange(
                'Week To Date',
                at(2026, 11, 30),
                endOfDay(at(2026, 12, 2))
            )
        ).toEqual({
            start: at(2026, 11, 2),
            end: at(2026, 11, 4, 23, 59, 59),
        })
    })

    it('maps month to date on a month end to the previous month end', () => {
        expect(
            getComparisonRange(
                'Month To Date',
                at(2026, 3, 1),
                endOfDay(at(2026, 3, 31))
            )
        ).toEqual({
            start: at(2026, 2, 1),
            end: at(2026, 2, 28, 23, 59, 59),
        })
    })

    it('compares a finished month with the whole previous month', () => {
        expect(
            getComparisonRange(
                'Last Month',
                at(2026, 11, 1),
                endOfDay(at(2026, 11, 30))
            )
        ).toEqual({
            start: at(2026, 10, 1),
            end: at(2026, 10, 31, 23, 59, 59),
        })
    })

    it('has no comparison for all time or custom ranges', () => {
        expect(getComparisonRange('All Time', null, null)).toBeNull()
        expect(
            getComparisonRange(
                null,
                at(2026, 11, 10),
                endOfDay(at(2026, 11, 12))
            )
        ).toBeNull()
    })
})

describe('formatComparisonLabel', () => {
    it('names a single day', () => {
        expect(
            formatComparisonLabel({
                start: at(2026, 12, 1),
                end: at(2026, 12, 1, 23, 59, 59),
            })
        ).toBe('Compared with Dec 1, 2026')
    })

    it('names a span of days', () => {
        expect(
            formatComparisonLabel({
                start: at(2026, 10, 1),
                end: at(2026, 10, 31, 23, 59, 59),
            })
        ).toBe('Compared with Oct 1, 2026 – Oct 31, 2026')
    })
})

describe('buildPeriodComparison', () => {
    const today = { start: at(2026, 12, 2), end: endOfDay(at(2026, 12, 2)) }
    const yesterday = { start: at(2026, 12, 1), end: endOfDay(at(2026, 12, 1)) }

    it('labels both periods and computes the change', () => {
        const comparison = buildPeriodComparison(today, yesterday, 120, 100)
        expect(comparison).toEqual({
            current: { label: 'Dec 2, 2026', amount: 120 },
            previous: { label: 'Dec 1, 2026', amount: 100 },
        })
        expect(getComparisonChange(comparison)).toBe(20)
    })

    it('has no comparison until both amounts are loaded', () => {
        expect(
            buildPeriodComparison(today, yesterday, 120, undefined)
        ).toBeNull()
        expect(buildPeriodComparison(today, null, 120, 100)).toBeNull()
    })
})

describe('getRaisedKickerLabel', () => {
    it('labels an empty custom range as all time', () => {
        expect(getRaisedKickerLabel(null, null, null)).toBe(
            'Total Raised All Time'
        )
    })
})

describe('formatTimeAgo', () => {
    const now = at(2026, 12, 3, 12)

    it('uses the largest whole unit', () => {
        expect(formatTimeAgo(at(2026, 12, 3, 11, 59, 30), now)).toBe('just now')
        expect(formatTimeAgo(at(2026, 12, 3, 11, 55), now)).toBe(
            '5 minutes ago'
        )
        expect(formatTimeAgo(at(2026, 12, 3, 3), now)).toBe('9 hours ago')
        expect(formatTimeAgo(at(2026, 12, 2, 9), now)).toBe('1 day ago')
        expect(formatTimeAgo(at(2026, 11, 12, 12), now)).toBe('3 weeks ago')
    })

    it('treats future times as just now', () => {
        expect(formatTimeAgo(at(2026, 12, 3, 12, 5), now)).toBe('just now')
    })
})
