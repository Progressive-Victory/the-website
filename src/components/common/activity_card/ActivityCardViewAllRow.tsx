'use client'

import styles from './ActivityCardViewAllRow.module.css'
import buttonStyles from '@/components/common/buttons/Button.module.css'
import { NavigationRow } from '@/components/common/list'
import { cn } from '@/util'
import { FiX } from 'react-icons/fi'

export interface ActivityCardViewAllRowProps {
    label: string
    href?: string
}

/**
 * The "View all …" row at the bottom of an activity card. Without `href` it
 * does nothing yet, and says so in red on hover.
 */
export function ActivityCardViewAllRow({
    label,
    href,
}: ActivityCardViewAllRowProps) {
    return (
        <NavigationRow
            href={href}
            className={cn(styles.row, !href && styles.pending)}
            label={
                <span className={styles.label}>
                    {href ? (
                        label
                    ) : (
                        <>
                            <span className={styles.defaultText}>{label}</span>
                            <span className={styles.pendingText}>
                                Not implemented yet
                                <FiX size={13} aria-hidden="true" />
                            </span>
                        </>
                    )}
                    <span
                        className={cn(
                            buttonStyles.navAffordance,
                            styles.chevron
                        )}
                        aria-hidden="true"
                    />
                </span>
            }
        />
    )
}
