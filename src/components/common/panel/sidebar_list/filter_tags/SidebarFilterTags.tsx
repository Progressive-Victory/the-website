'use client'

import { FilterTag } from './FilterTag'
import styles from './SidebarFilterTags.module.css'
import { cn } from '@/util'
import { useState, type ReactNode, type WheelEvent } from 'react'

/*
 * How To Use:
 *
 * SidebarFilterTags is the row of pill tags at the top of a panel sidebar.
 * Panel renders it from `sidebarList.filterTags`; it is not used directly.
 * One tag is active at a time; the active tag expands to show its label.
 * Each tag is a DropdownButton, so a tag with a `menu` opens it when the
 * already-active tag is clicked again.
 *
 *
 *
 * SidebarFilterTagsConfig:
 * - tags: The tags, in display order.
 * - activeTag: Key of the active tag.
 * - onChange: Called with the key of the tag to activate.
 *
 *
 * FilterTagConfig:
 * - key / label / icon / color: Identity and look of the tag.
 * - width: Width of the tag while active.
 * - truncate: Set false to show the whole label, using some of the padding.
 * - menu: Optional DropdownMenu opened by clicking the active tag.
 * - activeRedirect: Tag to switch to when the active tag has no menu and is
 *   clicked again. Defaults to the last tag, or the first tag for the last.
 *
 * Scrolling over the row jumps to the first tag (left/up) or last tag
 * (right/down).
 *
 *
 *
 * Example usage:
 *
 * <Panel
 *     sidebarList={{
 *         search: { search, onSearch },
 *         filterTags: {
 *             activeTag,
 *             onChange: setActiveTag,
 *             tags: [
 *                 { key: 'lists', label: 'My Lists', icon: <FaUserTag />, color: '#5997E0' },
 *                 {
 *                     key: 'all',
 *                     label: 'All',
 *                     icon: <FaUsers />,
 *                     color: '#3A3A3C',
 *                     menu: (
 *                         <DropdownMenu>
 *                             <DropdownMenuHeader title="Filter by" />
 *                             <DropdownMenuList>...</DropdownMenuList>
 *                         </DropdownMenu>
 *                     ),
 *                 },
 *             ],
 *         },
 *     }}
 * />
 *
 */

export interface FilterTagConfig {
    key: string
    label: string
    icon: ReactNode
    color: string
    width?: string
    truncate?: boolean
    activeRedirect?: string
    menu?: ReactNode
}

export interface SidebarFilterTagsConfig {
    tags: FilterTagConfig[]
    activeTag: string
    onChange: (key: string) => void
}

export function SidebarFilterTags({
    tags,
    activeTag,
    onChange,
}: SidebarFilterTagsConfig) {
    const [openTag, setOpenTag] = useState<string | null>(null)
    const firstKey = tags[0]?.key
    const lastKey = tags.at(-1)?.key

    const select = (key: string | undefined) => {
        setOpenTag(null)
        if (key !== undefined && key !== activeTag) onChange(key)
    }

    const handleWheel = (event: WheelEvent) => {
        const direction = event.deltaX !== 0 ? event.deltaX : event.deltaY
        if (direction !== 0) select(direction > 0 ? lastKey : firstKey)
    }

    return (
        <div
            className={cn(
                styles.container,
                openTag && styles.containerMenuOpen
            )}
            onWheel={handleWheel}
        >
            {tags.map((tag) => (
                <FilterTag
                    key={tag.key}
                    tag={tag}
                    isActive={activeTag === tag.key}
                    isOpen={openTag === tag.key}
                    redirectKey={
                        tag.activeRedirect ??
                        (tag.key === lastKey ? firstKey : lastKey)
                    }
                    onSelect={select}
                    onOpenChange={(open) => setOpenTag(open ? tag.key : null)}
                />
            ))}
        </div>
    )
}
