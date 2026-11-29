'use client'

import styles from './chartToolbar.module.css'
import {
    SidebarHeaderButton,
    type SidebarHeaderButtonMenu,
} from '@/components/common/navigation_stack/sidebar/Sidebar'
import { cn } from '@/util'
import { Fragment, type ReactNode } from 'react'

export interface ChartToolbarAction {
    key: string
    label: string
    icon: ReactNode
    onClick?: () => void
    menu?: SidebarHeaderButtonMenu
    disabled?: boolean
    selected?: boolean
    dividerAfter?: boolean
}

export function ChartToolbar({
    actions,
    className,
}: {
    actions: ChartToolbarAction[]
    className?: string
}) {
    return (
        <div
            role="toolbar"
            aria-label="Chart tools"
            className={cn(styles.toolbar, className)}
            onDoubleClickCapture={(event) => event.stopPropagation()}
        >
            {actions.map((action) => (
                <Fragment key={action.key}>
                    <SidebarHeaderButton
                        icon={action.icon}
                        label={action.label}
                        className={cn(
                            styles.button,
                            action.selected && styles.buttonSelected
                        )}
                        onClick={action.onClick}
                        menu={action.menu}
                        disabled={action.disabled}
                    />
                    {action.dividerAfter && (
                        <span className={styles.divider} aria-hidden="true" />
                    )}
                </Fragment>
            ))}
        </div>
    )
}
