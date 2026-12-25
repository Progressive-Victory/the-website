import {
    DropdownMenuCheckboxGroup,
    DropdownMenuItem,
    DropdownMenuList,
    DropdownMenuRadioGroup,
} from '../menu_types/ListMenu'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(cleanup)

const renderRadio = (value: string | undefined, required = false) => {
    const onValueChange = vi.fn()
    render(
        <DropdownMenuList>
            <DropdownMenuRadioGroup
                value={value}
                required={required}
                onValueChange={onValueChange}
            >
                <DropdownMenuItem type="radio" value="a">
                    Alpha
                </DropdownMenuItem>
                <DropdownMenuItem type="radio" value="b">
                    Beta
                </DropdownMenuItem>
            </DropdownMenuRadioGroup>
        </DropdownMenuList>
    )
    return onValueChange
}

describe('DropdownMenuRadioGroup', () => {
    it('checks the item matching the value', () => {
        renderRadio('a')

        expect(
            screen.getByRole('menuitemradio', { name: 'Alpha' })
        ).toHaveAttribute('aria-checked', 'true')
        expect(
            screen.getByRole('menuitemradio', { name: 'Beta' })
        ).toHaveAttribute('aria-checked', 'false')
    })

    it('picks an unchecked item', () => {
        const onValueChange = renderRadio('a')

        fireEvent.click(screen.getByRole('menuitemradio', { name: 'Beta' }))

        expect(onValueChange).toHaveBeenCalledWith('b')
    })

    it('clears the checked item when optional', () => {
        const onValueChange = renderRadio('a')

        fireEvent.click(screen.getByRole('menuitemradio', { name: 'Alpha' }))

        expect(onValueChange).toHaveBeenCalledWith(undefined)
    })

    it('keeps the checked item when required', () => {
        const onValueChange = renderRadio('a', true)

        fireEvent.click(screen.getByRole('menuitemradio', { name: 'Alpha' }))

        expect(onValueChange).not.toHaveBeenCalled()
    })
})

describe('DropdownMenuCheckboxGroup', () => {
    const renderCheckbox = (value: string[]) => {
        const onValueChange = vi.fn()
        render(
            <DropdownMenuList>
                <DropdownMenuCheckboxGroup
                    value={value}
                    onValueChange={onValueChange}
                >
                    <DropdownMenuItem type="checkbox" value="ca">
                        California
                    </DropdownMenuItem>
                    <DropdownMenuItem type="checkbox" value="ny">
                        New York
                    </DropdownMenuItem>
                </DropdownMenuCheckboxGroup>
            </DropdownMenuList>
        )
        return onValueChange
    }

    it('adds an unchecked value', () => {
        const onValueChange = renderCheckbox(['ca'])

        fireEvent.click(
            screen.getByRole('menuitemcheckbox', { name: 'New York' })
        )

        expect(onValueChange).toHaveBeenCalledWith(['ca', 'ny'])
    })

    it('removes a checked value', () => {
        const onValueChange = renderCheckbox(['ca', 'ny'])

        fireEvent.click(
            screen.getByRole('menuitemcheckbox', { name: 'California' })
        )

        expect(onValueChange).toHaveBeenCalledWith(['ny'])
    })
})

describe('DropdownMenuItem without a group', () => {
    it('keeps using the checked prop', () => {
        const onSelect = vi.fn()
        render(
            <DropdownMenuList>
                <DropdownMenuItem checked onSelect={onSelect}>
                    All
                </DropdownMenuItem>
            </DropdownMenuList>
        )

        const item = screen.getByRole('button', { name: 'All' })
        expect(item).toHaveAttribute('aria-current', 'true')
        fireEvent.click(item)
        expect(onSelect).toHaveBeenCalled()
    })
})
