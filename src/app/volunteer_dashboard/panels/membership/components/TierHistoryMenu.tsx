'use client'

import { useContributionRecords } from '../hooks'
import {
    buildAmountTimeline,
    buildTierTimeline,
    filterRecurringContributions,
} from '../membership.helpers'
import { MemberMenuProps, MembershipTier } from '../membership.types'
import tags from './Tags.module.css'
import styles from './TierHistoryMenu.module.css'
import {
    DropdownMenu,
    DropdownMenuCustom,
    DropdownMenuHeader,
} from '@/components/common'
import { cn, REPORTING_TIME_ZONE } from '@/util'

const tierTagClass: Record<MembershipTier, string> = {
    'Dues Paying Member': tags.tagMember,
    'Premium Member': tags.tagPremium,
    'Signature Member': tags.tagSignature,
    'Inner Circle Member': tags.tagInnerCircle,
}

const formatDate = (value: string) =>
    new Date(value).toLocaleDateString([], {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: REPORTING_TIME_ZONE,
    })

const formatAmount = (amount: number) =>
    amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

const HistoryMenu = ({
    closeDropdown,
    label,
    changeNoun,
    segments,
    message,
}: {
    closeDropdown: () => void
    label: string
    changeNoun: string
    segments: ReturnType<typeof buildTierTimeline>
    message?: string
}) => (
    <DropdownMenu onClose={closeDropdown} className={styles.tierHistoryOverlay}>
        <DropdownMenuHeader title={label} />
        <DropdownMenuCustom className={styles.tierHistoryBody}>
            {segments.length === 0 ? (
                <span className={styles.tierHistoryEmpty}>
                    {message ?? 'No recurring contributions found'}
                </span>
            ) : (
                <>
                    <span className={styles.tierHistorySummary}>
                        {segments.length} {changeNoun}
                        {segments.length === 1 ? '' : 's'}
                    </span>
                    <div className={styles.listBox}>
                        {segments.map((segment) => (
                            <div
                                key={`${segment.tier ?? 'none'}-${segment.from}`}
                                className={styles.tierRow}
                            >
                                <span className={styles.tierMeta}>
                                    <span
                                        className={cn(
                                            tags.tag,
                                            tags.tagTier,
                                            segment.tier
                                                ? tierTagClass[segment.tier]
                                                : tags.tagGhost
                                        )}
                                    >
                                        {segment.tier ?? 'Not A Member'}
                                    </span>
                                    <span className={styles.tierRange}>
                                        {formatDate(segment.from)}
                                        {segment.to !== segment.from &&
                                            ` – ${formatDate(segment.to)}`}
                                    </span>
                                    <span className={styles.tierPayments}>
                                        {segment.payments} payment
                                        {segment.payments === 1 ? '' : 's'}
                                    </span>
                                </span>
                                <span className={styles.tierAmount}>
                                    {formatAmount(segment.minAmount)}
                                    {segment.maxAmount !== segment.minAmount &&
                                        ` – ${formatAmount(segment.maxAmount)}`}
                                </span>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </DropdownMenuCustom>
    </DropdownMenu>
)

export const TierHistoryMenu = ({ member, closeDropdown }: MemberMenuProps) => {
    const { records, message } = useContributionRecords(member)
    return (
        <HistoryMenu
            closeDropdown={closeDropdown}
            label="Tier History"
            changeNoun="tier change"
            message={message}
            segments={buildTierTimeline(
                filterRecurringContributions(records)
            ).reverse()}
        />
    )
}

export const AmountHistoryMenu = ({
    member,
    closeDropdown,
}: MemberMenuProps) => {
    const { records, message } = useContributionRecords(member)
    return (
        <HistoryMenu
            closeDropdown={closeDropdown}
            label="Amount History"
            changeNoun="amount change"
            message={message}
            segments={buildAmountTimeline(
                filterRecurringContributions(records)
            ).reverse()}
        />
    )
}
