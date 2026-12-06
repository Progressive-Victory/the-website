'use client'

import styles from './ActivityCardFrame.module.css'
import { cn } from '@/util'
import { useId, type ReactNode } from 'react'
import type { IconType } from 'react-icons'

export interface ActivityCardFrameProps {
    title: string
    icon: IconType
    /** Controls at the right end of the header band, e.g. a filter. */
    headerRight?: ReactNode
    className?: string
    children: ReactNode
}

/**
 * An activity card's outer card and header band (icon and title), around any
 * body: rows in `ActivityCard`, or something else, like a map.
 */
export function ActivityCardFrame({
    title,
    icon: Icon,
    headerRight,
    className,
    children,
}: ActivityCardFrameProps) {
    const titleId = useId()

    return (
        <section
            className={cn(styles.card, className)}
            aria-labelledby={titleId}
        >
            <header className={styles.header}>
                <span className={styles.tileIcon} aria-hidden="true">
                    <Icon size={17} />
                </span>
                <h3 id={titleId} className={styles.title}>
                    {title}
                </h3>
                {headerRight != null && (
                    <div
                        className={styles.headerRight}
                        data-activity-card-controls
                    >
                        {headerRight}
                    </div>
                )}
            </header>
            {children}
        </section>
    )
}
