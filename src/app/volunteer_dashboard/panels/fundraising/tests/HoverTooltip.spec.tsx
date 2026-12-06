import { HoverTooltip } from '../HoverTooltip'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const renderTooltip = () => {
    render(
        <HoverTooltip content="Compared with Dec 1, 2026">+$12.00</HoverTooltip>
    )
    return {
        anchor: screen.getByText('+$12.00'),
        tooltip: screen.getByText('Compared with Dec 1, 2026'),
    }
}

describe('HoverTooltip', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
    })

    it('shows only after the pointer rests on it briefly', async () => {
        const { anchor, tooltip } = renderTooltip()

        fireEvent.pointerOver(anchor)
        await act(() => vi.advanceTimersByTimeAsync(150))
        expect(tooltip).toHaveAttribute('data-visible', 'false')

        await act(() => vi.advanceTimersByTimeAsync(100))
        expect(tooltip).toHaveAttribute('data-visible', 'true')

        fireEvent.pointerOut(anchor)
        expect(tooltip).toHaveAttribute('data-visible', 'false')
    })

    it('does not show when scrolling past it', async () => {
        const { anchor, tooltip } = renderTooltip()

        fireEvent.pointerOver(anchor)
        fireEvent.scroll(window)
        await act(() => vi.advanceTimersByTimeAsync(500))
        expect(tooltip).toHaveAttribute('data-visible', 'false')
    })
})
