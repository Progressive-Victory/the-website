import { formatTimeAgo } from './dates'
import { describe, expect, it } from 'vitest'

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) =>
    new Date(y, m - 1, d, h, min, s)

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
