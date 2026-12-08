import {
    DropdownMenuDateRange,
    type DateRangeValue,
} from '../menu_types/DateRangeMenu'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

beforeAll(() => {
    // jsdom lacks these; DropdownMenu uses them for its layout.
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

afterEach(cleanup)

const today: [Date, Date] = [
    new Date(2026, 2, 10),
    new Date(2026, 2, 10, 23, 59, 59),
]

const presets = [
    { key: 'Today', getRange: () => today },
    { key: 'All Time', getRange: (): [null, null] => [null, null] },
]

const todayValue: DateRangeValue = {
    start: today[0],
    end: today[1],
    preset: 'Today',
}

const selectButton = () => screen.getByRole('button', { name: /^Select/ })

describe('DropdownMenuDateRange', () => {
    it('only applies a changed range unless unchanged ranges are allowed', () => {
        const { rerender } = render(
            <DropdownMenuDateRange
                value={todayValue}
                presets={presets}
                onApply={vi.fn()}
            />
        )
        expect(selectButton()).toBeDisabled()

        rerender(
            <DropdownMenuDateRange
                value={todayValue}
                presets={presets}
                onApply={vi.fn()}
                allowUnchanged
            />
        )
        expect(selectButton()).toBeEnabled()
    })

    it('applies a preset without dates', () => {
        const onApply = vi.fn()
        render(
            <DropdownMenuDateRange
                value={todayValue}
                presets={presets}
                onApply={onApply}
            />
        )

        fireEvent.click(screen.getByRole('button', { name: 'All Time' }))
        fireEvent.click(selectButton())

        expect(onApply).toHaveBeenCalledWith({
            start: null,
            end: null,
            preset: 'All Time',
        })
    })

    it('waits for an end date before applying custom dates', () => {
        const onApply = vi.fn<(value: DateRangeValue) => void>()
        render(
            <DropdownMenuDateRange
                value={{ start: null, end: null, preset: null }}
                presets={presets}
                onApply={onApply}
            />
        )

        fireEvent.change(screen.getByLabelText('Start date'), {
            target: { value: '2026-03-01' },
        })
        expect(selectButton()).toHaveTextContent('Select End Date')
        expect(selectButton()).toBeDisabled()

        fireEvent.change(screen.getByLabelText('End date'), {
            target: { value: '2026-03-05' },
        })
        expect(selectButton()).toHaveTextContent(/^Select$/)
        fireEvent.click(selectButton())

        const [applied] = onApply.mock.calls[0]
        expect(applied.preset).toBeNull()
        expect(applied.start?.getDate()).toBe(1)
        expect(applied.end?.getDate()).toBe(5)
    })
})
