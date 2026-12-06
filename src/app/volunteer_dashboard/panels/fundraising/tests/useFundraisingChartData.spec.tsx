import {
    useChartFormOptions,
    useFundraisingChartData,
} from '../useFundraisingChartData'
import { buildChartBuckets } from '@/components/common/charts/timeBuckets'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

const getFundraisingTimeseries = vi.fn().mockResolvedValue([])
const getFundraisingForms = vi.fn()

vi.mock('@/queries', () => ({
    useActblueQueries: () => ({
        ready: true,
        getFundraisingTimeseries,
        getFundraisingForms,
    }),
}))

function wrapper({ children }: { children: ReactNode }) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe('useFundraisingChartData', () => {
    const buckets = buildChartBuckets(
        new Date(2026, 10, 1),
        new Date(2026, 10, 3, 23, 59, 59)
    )

    it('filters the chart to the selected forms', async () => {
        renderHook(
            () => useFundraisingChartData(buckets, ['pvmember', 'pvwebsite']),
            {
                wrapper,
            }
        )

        await waitFor(() => expect(getFundraisingTimeseries).toHaveBeenCalled())
        const [request] = getFundraisingTimeseries.mock.calls.at(-1) as [
            { forms?: string[] },
        ]
        expect(request.forms).toEqual(['pvmember', 'pvwebsite'])
    })

    it('sends no form for all forms', async () => {
        getFundraisingTimeseries.mockClear()
        renderHook(() => useFundraisingChartData(buckets, []), { wrapper })

        await waitFor(() => expect(getFundraisingTimeseries).toHaveBeenCalled())
        const [request] = getFundraisingTimeseries.mock.calls.at(-1) as [
            { forms?: string[] },
        ]
        expect(request.forms).toBeUndefined()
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
