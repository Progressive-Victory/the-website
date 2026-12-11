'use client'

import styles from './CustomMenu.module.css'
import { cn } from '@/util'
import type { HTMLAttributes, ReactNode } from 'react'

/*
 * How To Use:
 *
 * DropdownMenuCustom holds any menu content that isn't a list or another
 * menu type (toggles, pickers, details). It gives the standard spacing; pass
 * `className` for your own padding, scrolling or layout.
 *
 * DropdownMenuField is one labelled setting inside it: a small uppercase
 * label above its control.
 *
 * <DropdownMenu>
 *     <DropdownMenuHeader title="Chart Options" />
 *     <DropdownMenuCustom>
 *         <DropdownMenuField label="Time scale">
 *             <ToggleGroup ... />
 *         </DropdownMenuField>
 *     </DropdownMenuCustom>
 * </DropdownMenu>
 *
 */

export function DropdownMenuCustom({
    className,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    return <div className={cn(styles.custom, className)} {...props} />
}

export function DropdownMenuField({
    label,
    children,
}: {
    label: ReactNode
    children: ReactNode
}) {
    return (
        <div className={styles.field}>
            <span className={styles.fieldLabel}>{label}</span>
            {children}
        </div>
    )
}
