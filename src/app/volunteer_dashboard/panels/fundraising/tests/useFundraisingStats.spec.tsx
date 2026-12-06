import { endOfDay } from '../fundraising.helpers'
import { useFundraisingStats } from '../useFundraisingStats'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

const getFundraisingStats = vi.fn().mockResolvedValue({})

vi.mock('@/queries', () => ({
    useActblueQueries: () => ({
        ready: true,
        getFundraisingStats,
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

describe('useFundraisingStats', () => {
    it('filters the selected and comparison periods by form, not all time', async () => {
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
            expect(getFundraisingStats).toHaveBeenCalledTimes(3)
        )
        const requests = getFundraisingStats.mock.calls.map(
            ([options]) => options as { startDate?: string; forms?: string[] }
        )
        const dated = requests.filter((request) => request.startDate)
        const allTime = requests.filter((request) => !request.startDate)

        expect(dated).toHaveLength(2)
        for (const request of dated) {
            expect(request.forms).toEqual(['pvmember'])
        }
        expect(allTime).toHaveLength(1)
        expect(allTime[0].forms).toBeUndefined()
    })
})
