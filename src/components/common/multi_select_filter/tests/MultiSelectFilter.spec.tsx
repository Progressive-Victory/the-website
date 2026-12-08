import { MultiSelectFilter } from '../MultiSelectFilter'
import { fireEvent, render, screen, within } from '@testing-library/react'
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
        <MultiSelectFilter
            title="Contribution Forms"
            options={['pvmember', 'pvwebsite', 'progvic']}
            selected={selected}
            onChange={setSelected}
        />
    )
}

describe('MultiSelectFilter', () => {
    it('adds a chip per selected value, removes it, and clears all from the header', () => {
        render(<Harness />)
        const filterBy = screen.getByRole('button', { name: 'Filter By' })
        expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()

        fireEvent.click(filterBy)
        fireEvent.click(
            screen.getByRole('menuitemcheckbox', { name: 'pvmember' })
        )
        fireEvent.click(
            screen.getByRole('menuitemcheckbox', { name: 'progvic' })
        )
        expect(screen.queryByRole('button', { name: 'Filter By' })).toBeNull()
        expect(
            screen.getByRole('button', { name: 'Add filter' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Remove filter: pvmember' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Remove filter: progvic' })
        ).toBeInTheDocument()

        fireEvent.click(
            screen.getByRole('button', { name: 'Remove filter: pvmember' })
        )
        expect(
            screen.queryByRole('button', { name: 'Remove filter: pvmember' })
        ).toBeNull()
        expect(
            screen.getByRole('menuitemcheckbox', { name: 'pvmember' })
        ).toHaveAttribute('aria-checked', 'false')

        fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
        expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
    })

    it('hides the trigger when there are no options', () => {
        const { container } = render(
            <MultiSelectFilter
                title="Contribution Forms"
                options={[]}
                selected={[]}
                onChange={vi.fn()}
            />
        )
        expect(
            within(container).queryByRole('button', { name: 'Filter By' })
        ).toBeNull()
    })
})
