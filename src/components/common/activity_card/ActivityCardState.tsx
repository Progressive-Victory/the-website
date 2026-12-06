'use client'

import styles from './ActivityCardState.module.css'
import tagStyles from '@/components/common/navigation_stack/navigation_button/TagSection.module.css'
import { cn } from '@/util'
import type { IconType } from 'react-icons'

export interface ActivityCardStateProps {
    icon: IconType
    /** Why loading failed; shows the error view instead of the empty one. */
    error?: string | null
    errorTitle?: string
    onRetry?: () => void
    emptyTitle?: string
    emptyHint?: string
}

/** Fills an activity card's row slots when there's nothing to show, or loading failed. */
export function ActivityCardState({
    icon: Icon,
    error,
    errorTitle = 'Could not load',
    onRetry,
    emptyTitle,
    emptyHint,
}: ActivityCardStateProps) {
    const hint = error ?? emptyHint

    return (
        <div className={styles.state} role={error ? 'alert' : 'status'}>
            <span
                className={cn(
                    styles.icon,
                    error ? tagStyles.tagLabelLightRed : styles.iconNeutral
                )}
                aria-hidden="true"
            >
                <Icon size={18} />
            </span>
            <p className={cn(styles.title, error && styles.titleError)}>
                {error ? errorTitle : emptyTitle}
            </p>
            {hint && <p className={styles.hint}>{hint}</p>}
            {error && onRetry && (
                <button
                    type="button"
                    className={styles.retry}
                    onClick={onRetry}
                >
                    Retry
                </button>
            )}
        </div>
    )
}
