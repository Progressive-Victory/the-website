import {
    getRaisedKickerLabel,
    useChartFormOptions,
    useFundraisingDateRange,
    useFundraisingStats,
} from '../fundraising.helpers'
import { endOfDay } from '@/util'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

const getFundraisingStats = vi.fn().mockResolvedValue({})
const getFundraisingForms = vi.fn()

vi.mock('@/queries', () => ({
    useActblueQueries: () => ({
        ready: true,
        getFundraisingStats,
        getFundraisingForms,
        getContributions: vi.fn().mockResolvedValue({ count: 0, data: [] }),
    }),
}))

vi.mock('@/util/hooks', () => ({
    usePaginatedSearch: () => ({ query: {} }),
}))

function wrapper({ children }: { children: ReactNode }) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe('getRaisedKickerLabel', () => {
    it('labels an empty custom range as all time', () => {
        expect(getRaisedKickerLabel(null, null, null)).toBe(
            'Total Raised All Time'
        )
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

describe('useFundraisingStats', () => {
    it('filters the selected and comparison periods by form', async () => {
        renderHook(
            () =>
                useFundraisingStats({
                    startDate: new Date(2026, 10, 1),
                    endDate: endOfDay(new Date(2026, 10, 30)),
                    committedPreset: 'Last Month',
                    forms: ['pvmember'],
                }),
            { wrapper }
        )

        await waitFor(() =>
            expect(getFundraisingStats).toHaveBeenCalledTimes(2)
        )
        const requests = getFundraisingStats.mock.calls.map(
            ([options]) => options as { startDate?: string; forms?: string[] }
        )

        for (const request of requests) {
            expect(request.startDate).toBeDefined()
            expect(request.forms).toEqual(['pvmember'])
        }
    })
})

describe('useChartFormOptions', () => {
    it('lists only forms with donations in the range, plus selected ones', async () => {
        getFundraisingForms.mockResolvedValue([
            { form: 'pvmember', dollarsRaised: 100, contributionCount: 4 },
        ])
        const start = new Date('2026-11-01T04:00:00Z')
        const end = new Date('2026-12-01T04:59:59Z')

        const { result } = renderHook(
            () => useChartFormOptions(start, end, ['twitch-test']),
            { wrapper }
        )

        await waitFor(() =>
            expect(result.current).toEqual(['pvmember', 'twitch-test'])
        )
        const [request] = getFundraisingForms.mock.calls[0] as [
            Record<string, unknown>,
        ]
        expect(request).toMatchObject({
            startDate: start.toISOString(),
            endDate: end.toISOString(),
        })
    })
})
