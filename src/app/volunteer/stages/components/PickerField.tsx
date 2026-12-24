'use client'

import styles from './components.module.css'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuCustom,
    DropdownMenuFooter,
    DropdownMenuFooterButton,
    DropdownMenuHeader,
} from '@/components/common/dropdown'
import {
    PickerWheel,
    type PickerWheelOption,
} from '@/components/common/picker_wheel/PickerWheel'
import { cn } from '@/util'
import { useState } from 'react'
import { FiChevronDown } from 'react-icons/fi'

export function PickerField<V extends string | number>({
    label,
    value,
    options,
    onChange,
    placeholder,
    required = true,
}: {
    label: string
    value: V
    options: PickerWheelOption<V>[]
    onChange: (value: V) => void
    placeholder?: string
    required?: boolean
}) {
    const [draft, setDraft] = useState(value)
    const selected =
        value === ''
            ? undefined
            : options.find((option) => option.value === value)
    const title = placeholder ?? `Select ${label.toLowerCase()}`

    return (
        <div className={styles.fieldContainer}>
            <label className={styles.label}>
                {label}
                {required && (
                    <span className={styles.requiredIndicator}> *</span>
                )}
            </label>
            <DropdownButton
                buttonVariant="plain"
                containerClassName={styles.pickerContainer}
                className={cn(styles.input, styles.pickerTrigger)}
                onClick={() => setDraft(value)}
                menu={({ closeDropdown }) => (
                    <DropdownMenu
                        narrowLayoutMode="trigger"
                        className={styles.pickerOverlay}
                    >
                        <DropdownMenuHeader title={title} />
                        <DropdownMenuCustom>
                            <PickerWheel
                                aria-label={label}
                                options={options}
                                value={draft}
                                onChange={setDraft}
                                onPick={(picked) => {
                                    onChange(picked)
                                    closeDropdown()
                                }}
                                className={styles.pickerWheel}
                            />
                        </DropdownMenuCustom>
                        <DropdownMenuFooter>
                            <DropdownMenuFooterButton
                                className={styles.pickerConfirm}
                                disabled={draft === value}
                                onSelect={() => onChange(draft)}
                            >
                                Confirm
                            </DropdownMenuFooterButton>
                        </DropdownMenuFooter>
                    </DropdownMenu>
                )}
            >
                <span data-empty={!selected}>{selected?.label ?? title}</span>
                <FiChevronDown aria-hidden="true" />
            </DropdownButton>
        </div>
    )
}
