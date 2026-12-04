import { ChartFormFilter } from './ChartFormFilter'
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

beforeAll(() => {
    // jsdom lacks these; the dropdown overlay uses them for its layout.
    window.ResizeObserver = class {
        observe = vi.fn()
        unobserve = vi.fn()
        disconnect = vi.fn()
    }
    window.matchMedia = vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    })
})

function Harness() {
    const [selected, setSelected] = useState<string[]>([])
    return (
        <ChartFormFilter
            options={['pvmember', 'pvwebsite', 'progvic']}
            selected={selected}
            onChange={setSelected}
        />
    )
}

describe('ChartFormFilter', () => {
    it('selects several forms from the chip and clears them', () => {
        render(<Harness />)
        const chip = screen.getByRole('button', { name: /All forms/ })

        fireEvent.click(chip)
        fireEvent.click(
            screen.getByRole('menuitemcheckbox', { name: 'pvmember' })
        )
        expect(chip).toHaveTextContent('pvmember')

        fireEvent.click(
            screen.getByRole('menuitemcheckbox', { name: 'progvic' })
        )
        expect(chip).toHaveTextContent('2 forms')
        expect(
            screen.getByRole('menuitemcheckbox', { name: 'progvic' })
        ).toHaveAttribute('aria-checked', 'true')

        fireEvent.click(screen.getByRole('button', { name: 'Show all forms' }))
        expect(chip).toHaveTextContent('All forms')
    })
})
