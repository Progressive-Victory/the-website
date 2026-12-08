'use client'

import { BodyVariants } from '../ActivityCard'
import styles from './CustomBody.module.css'
import { cn } from '@/util'
import type { ReactNode } from 'react'

/*
 * How To Use:
 *
 * The body for an ActivityCard that shows something other than rows, like a
 * map. It reserves the same `rowCount` empty row slots as
 * ActivityCardListBody and lays your content over them, so the card is
 * exactly as tall as a list card with the same `rowCount`.
 *
 * Loading is up to the content (e.g. a skeleton in place of the map). If
 * loading fails, set `error` and the body shows the error view instead.
 *
 *
 *
 * ActivityCardCustomBodyProps:
 * - rowCount: Row slots to match, usually the same as the list cards next
 *             to it.
 * - error: Why loading failed. Set it to show the error view.
 * - errorTitle: Error view title, e.g. "Could not load map".
 * - onRetry: Called by the error view's Retry button.
 * - className: Additional CSS class applied to the box holding the content.
 * - children: The content, sized to fill the body.
 *
 *
 *
 * Example usage:
 *
 * <ActivityCard
 *     title="Donor Map"
 *     icon={FaMapLocationDot}
 *     footer={{ variant: 'custom', children: <MapReadout /> }}
 * >
 *     <ActivityCardCustomBody
 *         rowCount={5}
 *         error={mapError}
 *         errorTitle="Could not load map"
 *         onRetry={retryMap}
 *     >
 *         <StateGridMap fit … />
 *     </ActivityCardCustomBody>
 * </ActivityCard>
 *
 */

export interface ActivityCardCustomBodyProps {
    rowCount: number
    error?: string | null
    errorTitle?: string
    onRetry?: () => void
    className?: string
    children: ReactNode
}

export function ActivityCardCustomBody({
    rowCount,
    error,
    errorTitle,
    onRetry,
    className,
    children,
}: ActivityCardCustomBodyProps) {
    return (
        <BodyVariants
            rowCount={rowCount}
            error={error}
            errorTitle={errorTitle}
            onRetry={onRetry}
            content={
                <div className={cn(styles.content, className)}>{children}</div>
            }
        />
    )
}
