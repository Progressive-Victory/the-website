'use client'

import styles from './SidebarList.module.css'
import { NavigationButton } from '@/components/common/navigation_stack/navigation_button/NavigationButton'
import type {
    LabelPillPlacement,
    NavigationButtonType,
    SubTagProps,
} from '@/components/common/navigation_stack/navigation_button/NavigationButton'
import { StateView } from '@/components/common/state_view/StateView'
import { cn, parseErrorMessage } from '@/util'
import React from 'react'
import type { ReactNode } from 'react'
import { FiAlertTriangle, FiSearch } from 'react-icons/fi'

export interface SidebarBodyItemConfig<T> {
    key: string | number
    label: string
    labelAddon?: ReactNode
    labelAddonTooltip?: ReactNode
    labelClassName?: string
    labelPill?: string
    labelPillPlacement?: LabelPillPlacement
    ariaLabel?: string
    subtitle?: string
    tagLabel?: string
    tagCount?: number
    tagClassName?: string
    subTags?: SubTagProps[]
    icon?: ReactNode
    href: string
    buttonType?: NavigationButtonType
    children?: T[]
    onClick: (event: React.MouseEvent) => void
    draggable?: boolean
    onDragStart?: React.DragEventHandler<HTMLAnchorElement>
}

export interface SidebarBodyProps<T> {
    items: T[]
    pinnedItems?: T[]
    isLoading?: boolean
    skeleton?: { icon?: ReactNode; subtitle?: boolean }
    error?: unknown
    onRetry?: () => void
    selectedKey?: string | number | null
    renderItem: (item: T) => SidebarBodyItemConfig<T>
    getSectionLabel?: (item: T) => string
}

const SKELETON_COUNT = 10

function SidebarSkeletonItems({
    skeleton,
}: Pick<SidebarBodyProps<unknown>, 'skeleton'>) {
    return Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <NavigationButton
            key={index}
            loading
            label=""
            href=""
            icon={skeleton?.icon}
            subtitle={skeleton?.subtitle ? '' : undefined}
            className={styles.sidebarNavigationButton}
        />
    ))
}

export function SidebarBody<T>({
    items,
    pinnedItems,
    isLoading = false,
    skeleton,
    error = null,
    onRetry,
    selectedKey = null,
    renderItem,
    getSectionLabel,
}: SidebarBodyProps<T>) {
    const renderItemButton = (
        item: T,
        ancestorKeys: ReadonlySet<string | number> = new Set()
    ) => {
        const config = renderItem(item)
        const isGroup =
            config.buttonType === 'group' && !ancestorKeys.has(config.key)
        const groupChildren = isGroup ? (config.children ?? []) : []
        const childAncestorKeys = new Set(ancestorKeys).add(config.key)

        return (
            <NavigationButton
                key={config.key}
                active={selectedKey === config.key}
                href={config.href}
                label={config.label}
                labelAddon={config.labelAddon}
                labelAddonTooltip={config.labelAddonTooltip}
                classNames={{ label: config.labelClassName }}
                labelPill={config.labelPill}
                labelPillPlacement={config.labelPillPlacement}
                ariaLabel={config.ariaLabel}
                subtitle={config.subtitle}
                tag={
                    config.tagLabel != null || config.tagCount != null
                        ? {
                              label: config.tagLabel,
                              count: config.tagCount,
                              labelClassName: config.tagClassName,
                          }
                        : undefined
                }
                subTags={config.subTags}
                icon={config.icon}
                buttonType={config.buttonType}
                groupContent={groupChildren.map((child) =>
                    renderItemButton(child, childAncestorKeys)
                )}
                hasActiveGroupChild={groupChildren.some(
                    (child) => renderItem(child).key === selectedKey
                )}
                onClick={config.onClick}
                draggable={config.draggable}
                onDragStart={config.onDragStart}
                showIndicator={false}
                className={cn(
                    styles.sidebarNavigationButton,
                    ancestorKeys.size > 0 && styles.sidebarNavigationButtonChild
                )}
            />
        )
    }

    const renderList = () => {
        if (isLoading) return <SidebarSkeletonItems skeleton={skeleton} />
        if (error)
            return (
                <StateView
                    className={styles.sidebarState}
                    icon={FiAlertTriangle}
                    error={parseErrorMessage(error)}
                    onRetry={onRetry}
                />
            )
        if (items.length === 0 && !pinnedItems?.length)
            return (
                <StateView
                    className={styles.sidebarState}
                    icon={FiSearch}
                    emptyTitle="No results found"
                    emptyHint="Try a different search or filter."
                />
            )
        if (!getSectionLabel) return items.map((item) => renderItemButton(item))

        return items.flatMap((item, index) => {
            const section = getSectionLabel(item)
            const button = renderItemButton(item)
            if (index > 0 && section === getSectionLabel(items[index - 1]))
                return [button]

            return [
                <div
                    key={`section-${index}-${section}`}
                    role="presentation"
                    className={styles.sectionHeader}
                >
                    {section}
                </div>,
                button,
            ]
        })
    }

    return (
        <>
            {pinnedItems && pinnedItems.length > 0 && (
                <div className={styles.pinnedSection} data-pinned-section>
                    {pinnedItems.map((item) => renderItemButton(item))}
                </div>
            )}
            {renderList()}
        </>
    )
}
