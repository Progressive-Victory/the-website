'use client'

import styles from './ActivityCardSlots.module.css'
import {
    List,
    ListRowLabel,
    ListRowSkeletonBar,
} from '@/components/common/list'
import rowStyles from '@/components/common/list/ListRow.module.css'
import { cn } from '@/util'
import { Children, useId, type ReactNode } from 'react'

export interface ActivityCardSlotsProps {
    /** Rows the card always makes room for, so its height never changes. */
    rowCount: number
    loading?: boolean
    /** Rows to show (at most `rowCount`); empty slots fill the rest. */
    children?: ReactNode
    /** Laid over the row slots, e.g. an empty or error state. */
    overlay?: ReactNode
    /** Always shown last, e.g. a "View all" row. */
    footer?: ReactNode
}

/** A row's title on one line, cut off with an ellipsis; the full text shows on hover. */
export function ActivityCardRowTitle({ children }: { children: string }) {
    return (
        <span className={styles.rowTitle} title={children}>
            {children}
        </span>
    )
}

/** An empty two-line row, as tall as a real one; skeleton bars while loading. */
function PlaceholderRow({ skeleton }: { skeleton: boolean }) {
    const seed = useId()
    return (
        <div
            className={cn(rowStyles.row, !skeleton && styles.spacerRow)}
            aria-hidden="true"
        >
            <ListRowLabel
                label={skeleton ? <ListRowSkeletonBar seed={seed} /> : '\u00a0'}
                sublabel={
                    skeleton ? (
                        <ListRowSkeletonBar seed={`${seed}-sub`} />
                    ) : (
                        '\u00a0'
                    )
                }
            />
        </div>
    )
}

/** An activity card's body: a fixed number of row slots, then the footer. */
export function ActivityCardSlots({
    rowCount,
    loading = false,
    children,
    overlay,
    footer,
}: ActivityCardSlotsProps) {
    const emptySlots = Math.max(0, rowCount - Children.count(children))

    return (
        <List collapsible={false} loading={loading} className={styles.list}>
            <div className={styles.rows}>
                {children}
                {Array.from({ length: emptySlots }, (_, index) => (
                    <PlaceholderRow key={index} skeleton={loading} />
                ))}
                {overlay}
            </div>
            {footer}
        </List>
    )
}
