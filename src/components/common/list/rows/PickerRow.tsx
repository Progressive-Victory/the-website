'use client'

import { ListRow, type ListRowBaseProps } from '../ListRow'
import { useListField, type ListRowFieldProps } from '../useListField'
import styles from './PickerRow.module.css'
import fields from './fields.module.css'
import type { ListRowOption } from './types'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuCustom,
} from '@/components/common/dropdown'
import { PickerWheel } from '@/components/common/picker_wheel/PickerWheel'
import { cn } from '@/util'
import type { ReactNode } from 'react'
import { FaRegListAlt } from 'react-icons/fa'

interface PickerEditorProps {
    value?: string | number | null
    options: ListRowOption[]
    placeholder?: string
    visibleCount?: number
    triggerLabel?: string
    triggerClassName?: string
    onValueChange?: (value: string | number) => void
}

export function PickerEditor({
    value,
    options,
    placeholder = 'Select',
    visibleCount,
    triggerLabel,
    triggerClassName,
    onValueChange,
}: PickerEditorProps) {
    const selected = options.find((option) => option.value === value)

    return (
        <DropdownButton
            label={triggerLabel ?? selected?.label ?? placeholder}
            className={cn(fields.dropdownTrigger, triggerClassName)}
            menu={({ closeDropdown }) => (
                <DropdownMenu
                    narrowLayoutMode="trigger"
                    className={cn(fields.dropdownOverlay, styles.overlay)}
                >
                    <DropdownMenuCustom>
                        <PickerWheel
                            aria-label={placeholder}
                            options={options}
                            value={value}
                            onChange={(next) => onValueChange?.(next)}
                            onPick={(picked) => {
                                if (picked !== value) onValueChange?.(picked)
                                closeDropdown()
                            }}
                            visibleCount={visibleCount}
                            className={styles.wheel}
                        />
                    </DropdownMenuCustom>
                </DropdownMenu>
            )}
        />
    )
}

export interface PickerRowProps
    extends ListRowBaseProps, ListRowFieldProps<string | number> {
    options: ListRowOption[]
    placeholder?: string
    visibleCount?: number
    renderValue?: (option: ListRowOption) => ReactNode
}

export function PickerRow({
    value: valueProp,
    onValueChange: onValueChangeProp,
    field,
    getter,
    setter,
    validator,
    options,
    placeholder,
    visibleCount,
    renderValue,
    ...rowProps
}: PickerRowProps) {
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
    const selected = options.find((option) => option.value === value)
    return (
        <ListRow
            defaultIcon={<FaRegListAlt />}
            {...rowProps}
            invalid={invalid}
            value={
                value === ''
                    ? undefined
                    : selected && (renderValue?.(selected) ?? selected.label)
            }
            emptyLabel={
                rowProps.emptyLabel ??
                (value === '' ? selected?.label : undefined)
            }
            editor={
                <PickerEditor
                    value={value}
                    options={options}
                    placeholder={placeholder}
                    visibleCount={visibleCount}
                    onValueChange={onValueChange}
                />
            }
        />
    )
}
