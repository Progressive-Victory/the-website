'use client'

import styles from './FilterSubmenu.module.css'
import { DropdownOverlayButton } from '@/components/common'
import type { Key, ReactElement, ReactNode } from 'react'

export interface FilterSubmenuProps<T> {
    label: string
    icon: ReactElement
    active: boolean
    options: T[]
    emptyMessage?: string
    optionKey: (option: T) => Key
    optionLabel: (option: T) => ReactNode
    isSelected: (option: T) => boolean
    onSelect: (option?: T) => void
    closeDropdown: () => void
}

/** A filter menu row that opens a nested list of single-choice options. */
export function FilterSubmenu<T>({
    label,
    icon,
    active,
    options,
    emptyMessage,
    optionKey,
    optionLabel,
    isSelected,
    onSelect,
    closeDropdown,
}: FilterSubmenuProps<T>) {
    return (
        <DropdownOverlayButton
            icon={icon}
            selected={active}
            menu={({ closeMenu }) => (
                <div className={styles.menu}>
                    {emptyMessage && !options.length && (
                        <p className={styles.empty}>{emptyMessage}</p>
                    )}
                    {options.map((option) => (
                        <DropdownOverlayButton
                            key={optionKey(option)}
                            checked={isSelected(option)}
                            onCheckedChange={(checked) => {
                                onSelect(checked ? option : undefined)
                                closeMenu()
                                closeDropdown()
                            }}
                        >
                            {optionLabel(option)}
                        </DropdownOverlayButton>
                    ))}
                </div>
            )}
        >
            {label}
        </DropdownOverlayButton>
    )
}
