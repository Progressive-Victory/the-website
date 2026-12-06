import { TopDonors } from '../TopDonors'
import { getPresetRange } from '../fundraising.helpers'
import { useFundraisingDateRange } from '../useFundraisingDateRange'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getFundraisingDonors = vi.fn()
const getFundraisingForms = vi.fn().mockResolvedValue([])

vi.mock('@/queries', () => ({
    useActblueQueries: () => ({
        ready: true,
        getFundraisingDonors,
        getFundraisingForms,
    }),
}))

function TopDonorsWithPanel() {
    return <TopDonors panelRange={useFundraisingDateRange()} />
}

function renderTopDonors() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    return render(
        <QueryClientProvider client={client}>
            <TopDonorsWithPanel />
        </QueryClientProvider>
    )
}

describe('TopDonors', () => {
    beforeEach(() => getFundraisingDonors.mockReset())

    it('lists donors with dollars given and contributions for the panel range', async () => {
        getFundraisingDonors.mockResolvedValue([
            {
                email: 'ada@example.com',
                firstName: 'Ada',
                lastName: 'Lovelace',
                dollarsRaised: 1250.5,
                contributionCount: 12,
            },
            {
                email: 'anon@example.com',
                firstName: null,
                lastName: null,
                dollarsRaised: 25,
                contributionCount: 1,
            },
        ])
        const [start, end] = getPresetRange('Today')

        renderTopDonors()

        expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
        expect(screen.getByText('anon@example.com')).toBeInTheDocument()
        expect(
            screen.getByText(
                (_, el) =>
                    el?.textContent === '$1,250.50 given • 12 contributions'
            )
        ).toBeInTheDocument()

        const [request] = getFundraisingDonors.mock.calls[0] as [
            Record<string, unknown>,
        ]
        expect(request).toMatchObject({
            startDate: start?.toISOString(),
            endDate: end?.toISOString(),
            limit: 5,
        })
    })

    it('shows an empty state when no one gave in the range', async () => {
        getFundraisingDonors.mockResolvedValue([])

        renderTopDonors()

        expect(
            await screen.findByText('No donations in this range')
        ).toBeInTheDocument()
    })
})
