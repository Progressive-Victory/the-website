'use client'

import type { FilterTagConfig } from './SidebarFilterTags'
import styles from './SidebarFilterTags.module.css'
import { DropdownButton } from '@/components/common/dropdown'
import { cn } from '@/util'
import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { FiChevronDown } from 'react-icons/fi'

interface FilterTagProps {
    tag: FilterTagConfig
    isActive: boolean
    isOpen: boolean
    redirectKey: string | undefined
    onSelect: (key: string | undefined) => void
    onOpenChange: (open: boolean) => void
}

export function FilterTag({
    tag,
    isActive,
    isOpen,
    redirectKey,
    onSelect,
    onOpenChange,
}: FilterTagProps) {
    const labelRef = useRef<HTMLSpanElement>(null)
    const [labelWidth, setLabelWidth] = useState(0)
    const hasMenu = tag.menu !== undefined

    useLayoutEffect(() => {
        if (labelRef.current) setLabelWidth(labelRef.current.scrollWidth + 1)
    }, [tag.label, isActive])

    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        if (isActive && hasMenu) return

        event.preventDefault()
        onSelect(isActive ? redirectKey : tag.key)
    }

    return (
        <DropdownButton
            buttonVariant="plain"
            containerClassName={styles.tagWrapper}
            className={cn(
                styles.tag,
                isActive && styles.active,
                hasMenu && styles.hasDropdown
            )}
            style={
                isActive
                    ? { background: tag.color, color: '#fff', width: tag.width }
                    : undefined
            }
            aria-haspopup={hasMenu ? 'menu' : undefined}
            aria-expanded={hasMenu && isActive ? isOpen : undefined}
            open={isOpen}
            onOpenChange={onOpenChange}
            onClick={handleClick}
            menu={tag.menu}
        >
            <span className={styles.icon}>{tag.icon}</span>
            <div
                className={cn(
                    styles.labelWrapper,
                    isActive && styles.labelWrapperActive,
                    tag.truncate === false && styles.labelWrapperFull
                )}
                style={{ width: isActive ? `${labelWidth}px` : 0 }}
            >
                <span
                    ref={labelRef}
                    className={cn(
                        styles.label,
                        isActive ? styles.labelFadeIn : styles.labelFadeOut
                    )}
                >
                    {tag.label}
                </span>
            </div>
            {hasMenu && (
                <div
                    className={styles.chevronWrapper}
                    style={{ width: isActive ? '0.75rem' : 0 }}
                >
                    <FiChevronDown
                        className={cn(
                            styles.chevron,
                            isOpen && styles.chevronOpen,
                            isActive ? styles.labelFadeIn : styles.labelFadeOut
                        )}
                        size={12}
                        aria-hidden="true"
                    />
                </div>
            )}
        </DropdownButton>
    )
}
