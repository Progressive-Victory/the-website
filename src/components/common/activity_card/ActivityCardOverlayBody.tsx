'use client'

import styles from './ActivityCardOverlayBody.module.css'
import { ActivityCardSlots } from './ActivityCardSlots'
import { ActivityCardState } from './ActivityCardState'
import { cn } from '@/util'
import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'

export interface ActivityCardOverlayBodyProps {
    rowCount: number
    overlay: ReactNode
    footer?: ReactNode
    overlayClassName?: string
    /** The card's icon, for the error state. */
    icon: IconType
    /** Why loading failed; replaces `overlay` with the error state. */
    error?: string | null
    errorTitle?: string
    onRetry?: () => void
}

/**
 * A list card's body without the list: `rowCount` empty row slots with
 * `overlay` laid over them, then the footer. Gives any content (e.g. a map)
 * exactly the height of an `ActivityCard` with the same `rowCount`.
 */
export function ActivityCardOverlayBody({
    rowCount,
    overlay,
    footer,
    overlayClassName,
    icon,
    error,
    errorTitle,
    onRetry,
}: ActivityCardOverlayBodyProps) {
    return (
        <ActivityCardSlots
            rowCount={rowCount}
            footer={footer}
            overlay={
                error ? (
                    <ActivityCardState
                        icon={icon}
                        error={error}
                        errorTitle={errorTitle}
                        onRetry={onRetry}
                    />
                ) : (
                    <div className={cn(styles.overlay, overlayClassName)}>
                        {overlay}
                    </div>
                )
            }
        />
    )
}
