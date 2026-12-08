import { ChartFormFilter } from '../ChartFormFilter'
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
        <ChartFormFilter
            options={['pvmember', 'pvwebsite', 'progvic']}
            selected={selected}
            onChange={setSelected}
        />
    )
}

describe('ChartFormFilter', () => {
    it('adds a tag per selected form, removes it, and clears all from the header', () => {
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
            screen.getByRole('button', { name: 'Add form filter' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Remove form filter: pvmember' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Remove form filter: progvic' })
        ).toBeInTheDocument()

        fireEvent.click(
            screen.getByRole('button', { name: 'Remove form filter: pvmember' })
        )
        expect(
            screen.queryByRole('button', {
                name: 'Remove form filter: pvmember',
            })
        ).toBeNull()
        expect(
            screen.getByRole('menuitemcheckbox', { name: 'pvmember' })
        ).toHaveAttribute('aria-checked', 'false')

        fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
        expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
    })
})

describe('ChartFormFilter with no forms', () => {
    it('hides Filter By when no forms had donations in the range', () => {
        const { container } = render(
            <ChartFormFilter options={[]} selected={[]} onChange={vi.fn()} />
        )
        expect(
            within(container).queryByRole('button', { name: 'Filter By' })
        ).toBeNull()
    })
})
