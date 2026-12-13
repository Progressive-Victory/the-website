'use client'

import styles from './VerificationBadge.module.css'
import { VerifiedBadgeIcon } from '@/components/common/icons/VerifiedBadgeIcon'
import { cn } from '@/util'
import { VerificationStatus } from 'pv-contracts/data'

export type BadgeMode = 'off' | 'simple' | 'complex'

const BADGE_CLASSES: Record<
    BadgeMode,
    Partial<Record<VerificationStatus, string>>
> = {
    off: {},
    simple: {
        [VerificationStatus.VERIFIED]: styles.verified,
        [VerificationStatus.VERIFIED_PLUS]: styles.verified,
    },
    complex: {
        [VerificationStatus.PARTIALLY_VERIFIED]: styles.partial,
        [VerificationStatus.VERIFIED]: styles.verified,
        [VerificationStatus.VERIFIED_PLUS]: styles.plus,
    },
}

export const renderVerifiedBadge = (
    status: VerificationStatus,
    mode: BadgeMode
) => {
    const className = BADGE_CLASSES[mode][status]
    return (
        className && (
            <VerifiedBadgeIcon className={cn(styles.badge, className)} />
        )
    )
}

export const renderStatusBadge = (status: VerificationStatus) =>
    renderVerifiedBadge(status, 'complex') ?? (
        <VerifiedBadgeIcon
            variant="outline"
            mark="none"
            className={cn(styles.badge, styles.unverified)}
        />
    )
