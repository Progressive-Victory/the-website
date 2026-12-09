import { RecentContributions } from '../RecentContributions'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ActBlueDonationPacket } from 'pv-contracts/data'
import { SortDirection } from 'pv-contracts/requests'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getContributions = vi.fn()

vi.mock('@/queries', () => ({
    useActblueQueries: () => ({ ready: true, getContributions }),
}))

const contribution = (
    overrides: Partial<ActBlueDonationPacket>
): ActBlueDonationPacket => ({
    sequence: 0,
    amount: 5,
    recurringAmount: null,
    paidAt: new Date(),
    lineitemId: 1,
    amountLessAbFees: 4.5,
    contributionForm: 'pvmember',
    orderNumber: 'AB1',
    isRecurring: false,
    isPaypal: false,
    isMobile: false,
    isExpress: false,
    isFirstDonation: false,
    recurringPeriod: 'once',
    recurringDuration: null,
    firstName: 'Sean',
    lastName: 'Provenza',
    state: 'PA',
    email: 'sean@example.com',
    kind: 'page',
    ...overrides,
})

function renderRecent() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    return render(
        <QueryClientProvider client={client}>
            <RecentContributions />
        </QueryClientProvider>
    )
}

describe('RecentContributions', () => {
    beforeEach(() => getContributions.mockReset())

    it('lists the latest contributions linking to each one', async () => {
        getContributions.mockResolvedValue({
            count: 2,
            data: [
                contribution({
                    lineitemId: 11,
                    isRecurring: true,
                    recurringPeriod: 'monthly',
                    sequence: 20,
                }),
                contribution({
                    lineitemId: 13,
                    firstName: 'Duncan',
                    lastName: 'Brown',
                    isRecurring: true,
                    recurringPeriod: 'monthly',
                    sequence: 0,
                }),
                contribution({
                    lineitemId: 12,
                    firstName: 'Jomei',
                    lastName: 'Bernier',
                    amount: 25,
                    isFirstDonation: true,
                }),
            ],
        })

        renderRecent()

        const sean = await screen.findByRole('link', { name: /Sean Provenza/ })
        expect(sean).toHaveAttribute(
            'href',
            '/volunteer_dashboard/panels/contributions?lineitemId=11'
        )
        expect(sean).toHaveTextContent('Recurring')
        expect(sean).toHaveTextContent('Recurring for 21 months')
        expect(sean).toHaveTextContent('$5.00 • just now')

        const duncan = screen.getByRole('link', { name: /Duncan Brown/ })
        expect(duncan).toHaveTextContent('New Recurring')
        expect(duncan).toHaveTextContent('Recurring for 1 month')
        expect(sean).not.toHaveTextContent('New Recurring')
        expect(sean).not.toHaveTextContent('First-time')

        const jomei = screen.getByRole('link', { name: /Jomei Bernier/ })
        expect(jomei).toHaveTextContent('Jomei BernierFirst-time')
        expect(jomei).toHaveTextContent('One-Time')
        expect(jomei).not.toHaveTextContent('Recurring')
        expect(jomei).not.toHaveTextContent('Recurring for')
        expect(jomei).toHaveTextContent('$25.00 • just now')

        expect(
            screen.getByRole('link', { name: 'View all contributions' })
        ).toHaveAttribute('href', '/volunteer_dashboard/panels/contributions')
        const [{ search }] = getContributions.mock.calls[0] as [
            { search: Record<string, unknown> },
        ]
        expect(search).toMatchObject({
            limit: 5,
            sortField: 'paid_at',
            sort: SortDirection.DESC,
        })
    })

    it('shows an empty state when there are no contributions', async () => {
        getContributions.mockResolvedValue({ count: 0, data: [] })

        renderRecent()

        expect(
            await screen.findByText('No contributions yet')
        ).toBeInTheDocument()
    })
})
