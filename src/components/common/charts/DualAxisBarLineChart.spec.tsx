import { Chart, type ChartPoint } from './DualAxisBarLineChart'
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

const point = (
    overrides: Partial<ChartPoint> & { key: string }
): ChartPoint => ({
    fullLabel: overrides.key,
    primaryBarValue: 0,
    secondaryBarValue: 0,
    lineValue: 0,
    ...overrides,
})

describe('Chart', () => {
    afterEach(cleanup)

    it('reports unavailable periods instead of zero values', () => {
        render(
            <Chart
                points={[
                    point({ key: 'Loaded', primaryBarValue: 12 }),
                    point({ key: 'Failed', unavailable: true }),
                ]}
                valueFormatters={{
                    primaryBar: (value) => `$${value}`,
                    secondaryBar: (value) => `$${value}`,
                    line: (value) => String(value),
                }}
            />
        )

        const failedRow = screen.getByRole('row', { name: /Failed/ })
        expect(within(failedRow).getByText('Unavailable')).toBeInTheDocument()
        expect(within(failedRow).queryByText('$0')).not.toBeInTheDocument()

        const loadedRow = screen.getByRole('row', { name: /Loaded/ })
        expect(within(loadedRow).getByText('$12')).toBeInTheDocument()
    })

    it('shows a loading state instead of the plot while loading', () => {
        render(<Chart title="Volume" points={[point({ key: 'A' })]} loading />)

        const plot = screen.getByRole('img', { name: 'Loading Volume' })
        expect(plot.parentElement).toHaveAttribute('aria-busy', 'true')
    })
})
