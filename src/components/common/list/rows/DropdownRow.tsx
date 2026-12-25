'use client'

import { ListRow, type ListRowBaseProps } from '../ListRow'
import { useListField, type ListRowFieldProps } from '../useListField'
import styles from './DropdownRow.module.css'
import fields from './fields.module.css'
import type { ListRowOption } from './types'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuItem,
    DropdownMenuList,
    DropdownMenuRadioGroup,
} from '@/components/common/dropdown'
import type { DropdownButtonProps } from '@/components/common/dropdown/DropdownButton'
import { FaRegCaretSquareDown } from 'react-icons/fa'

export interface DropdownRowProps
    extends ListRowBaseProps, ListRowFieldProps<string | number> {
    options?: ListRowOption[]
    placeholder?: string
    triggerLabel?: string
    onTriggerClick?: DropdownButtonProps['onClick']
    menu?: DropdownButtonProps['menu']
}

export function DropdownRow({
    value: valueProp,
    onValueChange: onValueChangeProp,
    field,
    getter,
    setter,
    validator,
    options,
    placeholder = 'Select',
    triggerLabel,
    onTriggerClick,
    menu,
    ...rowProps
}: DropdownRowProps) {
    const { value, onValueChange, invalid } = useListField<string | number>(
        {
            value: valueProp,
            onValueChange: onValueChangeProp,
            field,
            getter,
            setter,
            validator,
        },
        {
            required: rowProps.indicator === 'required',
            isEmpty: (value) => value == null || value === '',
            editing: rowProps.editing,
        }
    )
    const selected = options?.find((option) => option.value === value)
    const defaultMenu = (
        <DropdownMenu
            narrowLayoutMode="trigger"
            className={fields.dropdownOverlay}
        >
            <DropdownMenuList className={styles.options}>
                <DropdownMenuRadioGroup
                    value={value}
                    required
                    onValueChange={(next) => {
                        if (next !== undefined) onValueChange(next)
                    }}
                >
                    {(options ?? []).map((option) => (
                        <DropdownMenuItem
                            key={option.value}
                            type="radio"
                            value={option.value}
                        >
                            {option.label}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuList>
        </DropdownMenu>
    )

    return (
        <ListRow
            defaultIcon={<FaRegCaretSquareDown />}
            {...rowProps}
            invalid={invalid}
            value={value === '' ? undefined : (selected?.label ?? value)}
            emptyLabel={
                rowProps.emptyLabel ??
                (value === '' ? selected?.label : undefined)
            }
            editor={
                <DropdownButton
                    label={triggerLabel ?? selected?.label ?? placeholder}
                    className={fields.dropdownTrigger}
                    onClick={onTriggerClick}
                    menu={menu ?? defaultMenu}
                />
            }
        />
    )
}
