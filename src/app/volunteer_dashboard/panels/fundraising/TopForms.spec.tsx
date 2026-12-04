import { TopForms } from './TopForms'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getFundraisingForms = vi.fn()

vi.mock('@/queries', () => ({
    useActblueQueries: () => ({ ready: true, getFundraisingForms }),
}))

function renderTopForms(startDate: Date | null, endDate: Date | null) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    return render(
        <QueryClientProvider client={client}>
            <TopForms startDate={startDate} endDate={endDate} />
        </QueryClientProvider>
    )
}

describe('TopForms', () => {
    beforeEach(() => getFundraisingForms.mockReset())

    it('lists forms with dollars raised and contributions for the range', async () => {
        getFundraisingForms.mockResolvedValue([
            {
                form: 'pvmember',
                dollarsRaised: 7040.22,
                contributionCount: 494,
            },
            { form: 'canvasshouse', dollarsRaised: 50, contributionCount: 1 },
        ])
        const start = new Date('2026-11-27T05:00:00Z')
        const end = new Date('2026-12-04T04:59:59Z')

        renderTopForms(start, end)

        expect(await screen.findByText('pvmember')).toBeInTheDocument()
        expect(
            screen.getByText(
                (_, el) =>
                    el?.textContent === '$7,040.22 raised • 494 contributions'
            )
        ).toBeInTheDocument()
        expect(
            screen.getByText(
                (_, el) => el?.textContent === '$50.00 raised • 1 contribution'
            )
        ).toBeInTheDocument()

        const [request] = getFundraisingForms.mock.calls[0] as [
            Record<string, unknown>,
        ]
        expect(request).toMatchObject({
            startDate: start.toISOString(),
            endDate: end.toISOString(),
            limit: 5,
        })
    })

    it('shows an empty state when nothing was raised in the range', async () => {
        getFundraisingForms.mockResolvedValue([])

        renderTopForms(null, null)

        expect(
            await screen.findByText('No donations in this range')
        ).toBeInTheDocument()
    })
})

describe('TopForms height', () => {
    it('fills unused slots so the card is always five rows tall', async () => {
        getFundraisingForms.mockResolvedValue([
            { form: 'pvmember', dollarsRaised: 10, contributionCount: 1 },
            { form: 'progvic', dollarsRaised: 5, contributionCount: 1 },
        ])

        const { container } = renderTopForms(null, null)

        await screen.findByText('progvic')
        // Two real rows plus three hidden spacer rows.
        expect(
            container.querySelectorAll('div[aria-hidden="true"]')
        ).toHaveLength(3)
    })
})
