'use client'

import {
    ActivityCardFrame,
    type ActivityCardFrameProps,
} from './ActivityCardFrame'
import { ActivityCardSlots } from './ActivityCardSlots'
import {
    ActivityCardState,
    type ActivityCardStateProps,
} from './ActivityCardState'
import { Children, type ReactNode } from 'react'

export interface ActivityCardProps
    extends
        Omit<ActivityCardFrameProps, 'children'>,
        Omit<ActivityCardStateProps, 'icon'> {
    /** Rows the card always makes room for, so its height never changes. */
    rowCount: number
    loading?: boolean
    /** Shown, with `emptyHint`, when loaded with no rows. */
    emptyTitle: string
    /** Rows shown once loaded (at most `rowCount`). */
    children?: ReactNode
    /** Always shown last, e.g. a "View all" row. */
    footer?: ReactNode
}

/**
 * A small list card: a header band with an icon and title, then a fixed
 * number of row slots and an optional footer. Loading, empty and error states
 * fill the same slots, so the card's height never changes.
 */
export function ActivityCard({
    title,
    icon,
    headerRight,
    className,
    rowCount,
    loading = false,
    error,
    errorTitle,
    onRetry,
    emptyTitle,
    emptyHint,
    children,
    footer,
}: ActivityCardProps) {
    const rows = loading || error ? null : children
    const showState = !loading && (Boolean(error) || Children.count(rows) === 0)

    return (
        <ActivityCardFrame
            title={title}
            icon={icon}
            headerRight={headerRight}
            className={className}
        >
            <ActivityCardSlots
                rowCount={rowCount}
                loading={loading}
                footer={footer}
                overlay={
                    showState && (
                        <ActivityCardState
                            icon={icon}
                            error={error}
                            errorTitle={errorTitle}
                            onRetry={onRetry}
                            emptyTitle={emptyTitle}
                            emptyHint={emptyHint}
                        />
                    )
                }
            >
                {rows}
            </ActivityCardSlots>
        </ActivityCardFrame>
    )
}
