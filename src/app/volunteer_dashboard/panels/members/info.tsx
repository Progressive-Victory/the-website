'use client'

import { UpdaterAvatar } from './components/UpdaterAvatar'
import { renderStatusBadge } from './components/VerificationBadge'
import styles from './info.module.css'
import { normalizeMeridiem } from './panel_views/HistoryView'
import tags from '@/app/volunteer_dashboard/panels/membership/components/Tags.module.css'
import {
    formatPhone,
    formatUserAddress,
    joinName,
    normalizeDiscordHandle,
} from '@/app/volunteer_dashboard/panels/membership/membership.helpers'
import type {
    DescribeChange,
    UserHistoryEntry,
} from '@/app/volunteer_dashboard/panels/membership/membership.types'
import {
    shirtSizeClass,
    shirtSizeLabel,
} from '@/app/volunteer_dashboard/panels/membership/membershipCells'
import { List, ListBreak, ListRow, NavigationRow } from '@/components/common'
import { BackButton } from '@/components/common/buttons'
import { verificationStatusOptions, shirtSizeOptions } from '@/models'
import { dateService } from '@/services'
import { cn, DOT_SEPARATOR } from '@/util'
import { useFetch } from '@/util/hooks'
import { skipToken, useQuery } from '@tanstack/react-query'
import {
    ShirtSize,
    VerificationStatus,
    zUser,
    type User,
} from 'pv-contracts/data'
import { useState, type ReactNode } from 'react'
import { FaArrowRight, FaCheck } from 'react-icons/fa'

const HISTORY_LIMIT = 5

const formatHistoryDate = (value: Date) =>
    value.toLocaleDateString([], {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    })

const formatHistoryTime = (value: Date) =>
    normalizeMeridiem(
        value.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    )

const formatRecentChange = (value: Date) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const day = new Date(value)
    day.setHours(0, 0, 0, 0)
    const diffDays = Math.round((today.getTime() - day.getTime()) / 86_400_000)

    if (diffDays <= 0) return formatHistoryTime(value)
    if (diffDays <= 6) return value.toLocaleString([], { weekday: 'long' })

    const month = value
        .toLocaleString([], { month: 'short' })
        .replace(/\.$/, '')
    return `${month}. ${value.getDate()}, ${value.getFullYear()}`
}

interface HistoryEntry {
    update: UserHistoryEntry
    previous?: UserHistoryEntry
    label: string
    value: string
}

const buildHistory = (user: User, describeChange: DescribeChange) => {
    const entries: HistoryEntry[] = []
    let previous: UserHistoryEntry | undefined

    const ascending = (user.history ?? [])
        .slice()
        .sort(
            (a, b) =>
                a.historyWhenUpdatedUtc.getTime() -
                b.historyWhenUpdatedUtc.getTime()
        )

    for (const update of ascending) {
        const change = describeChange(update, previous)
        if (!change) continue
        entries.push({ update, previous, ...change })
        previous = update
    }

    return entries.reverse().slice(0, HISTORY_LIMIT)
}

interface FieldSource {
    key: string
    label: string
    value?: string
}

type RenderValue = (value: string) => ReactNode

const renderShirtSizeTag = (size: ShirtSize) => (
    <span className={cn(tags.tag, styles.sizeTag, shirtSizeClass[size])}>
        {shirtSizeLabel(size)}
    </span>
)

function SourceRow({
    source,
    selected,
    identical,
    editing,
    renderValue,
    onSelect,
}: {
    source: FieldSource
    selected: boolean
    identical: boolean
    editing: boolean
    renderValue: RenderValue
    onSelect: () => void
}) {
    return (
        <button
            type="button"
            className={styles.row}
            disabled={!editing || !source.value}
            data-empty={!source.value}
            aria-pressed={selected}
            onClick={onSelect}
        >
            <span className={styles.rowLabel}>{source.label}</span>
            <span className={styles.rowValue}>
                {identical
                    ? 'Identical'
                    : source.value
                      ? renderValue(source.value)
                      : `No ${source.label} Info`}
            </span>
            <FaCheck className={styles.check} data-visible={selected} />
        </button>
    )
}

function HistoryDetail({
    entry,
    label,
    previousValue,
    renderValue,
    onBack,
}: {
    entry: HistoryEntry
    label: string
    previousValue: (entry: UserHistoryEntry) => string | undefined
    renderValue: RenderValue
    onBack: () => void
}) {
    const { update, previous, value } = entry
    const before = previous && previousValue(previous)
    const whoId = update.historyWhoUpdatedId
    const { ready, onGet } = useFetch()
    const updaterQuery = useQuery({
        queryKey: ['/users/:userId', whoId],
        queryFn:
            ready && whoId
                ? ({ signal }) =>
                      onGet('/users/:userId', zUser, {
                          params: { userId: whoId },
                          signal,
                      })
                : skipToken,
    })
    const name = joinName(
        updaterQuery.data?.firstName,
        updaterQuery.data?.lastName
    )
    const updatedBy = name ?? (whoId ? `User #${whoId}` : 'System')

    return (
        <>
            <div className={styles.header}>
                <BackButton
                    label={label}
                    onClick={onBack}
                    className={styles.backButton}
                />
            </div>

            <div className={styles.section}>
                <List
                    title={entry.label}
                    collapsible={false}
                    editing={false}
                    className={styles.list}
                >
                    <div className={styles.compare}>
                        <span
                            className={styles.compareValue}
                            data-empty={!before}
                        >
                            {before ? renderValue(before) : 'None'}
                        </span>
                        <FaArrowRight className={styles.compareArrow} />
                        <span className={styles.compareValue} data-current>
                            {renderValue(value)}
                        </span>
                    </div>
                </List>
            </div>

            <div className={styles.section}>
                <List
                    title="Details"
                    collapsible={false}
                    editing={false}
                    className={styles.list}
                >
                    <ListRow label="Changed By" value={updatedBy} />
                    <ListRow
                        label="Source"
                        value={update.historyDataSource}
                        emptyLabel="Unknown"
                    />
                    <ListBreak />
                    <ListRow
                        label="Date"
                        value={
                            <span className={styles.dateTag}>
                                {formatHistoryDate(
                                    update.historyWhenUpdatedUtc
                                )}
                                {` ${DOT_SEPARATOR} `}
                                {formatHistoryTime(
                                    update.historyWhenUpdatedUtc
                                )}
                            </span>
                        }
                    />
                </List>
            </div>
        </>
    )
}

interface FieldInfoProps {
    user: User
    label: string
    sources?: FieldSource[]
    describeChange?: DescribeChange
    previousValue: (entry: UserHistoryEntry) => string | undefined
    disclaimer: string
    onSave?: () => void
    children?: ReactNode
    renderValue?: RenderValue
}

function FieldInfo({
    user,
    label,
    sources = [],
    describeChange,
    previousValue,
    disclaimer,
    onSave,
    children,
    renderValue = (value) => value,
}: FieldInfoProps) {
    const [selectedKey, setSelectedKey] = useState(
        sources.find((source) => source.value)?.key
    )
    const [editingSource, setEditingSource] = useState(false)
    const [draftKey, setDraftKey] = useState(selectedKey)
    const shownKey = editingSource ? draftKey : selectedKey
    const changed = editingSource && draftKey !== selectedKey
    const editLabel = changed ? 'Save' : 'Cancel'
    const active = sources.find((source) => source.key === shownKey)
    const history = describeChange && buildHistory(user, describeChange)
    const [detail, setDetail] = useState<HistoryEntry>()
    const [pushed, setPushed] = useState(false)

    const toggleEditing = () => {
        if (changed) {
            setSelectedKey(draftKey)
            onSave?.()
        }
        if (!editingSource) setDraftKey(selectedKey)
        setEditingSource(!editingSource)
    }

    return (
        <div className={styles.stack} data-pushed={pushed}>
            <div className={cn(styles.page, styles.root)}>
                {children}
                {sources.length > 0 && (
                    <div className={styles.section}>
                        <List
                            title={
                                <span className={styles.title}>
                                    Source
                                    <button
                                        type="button"
                                        className={styles.editButton}
                                        data-editing={editingSource}
                                        data-primary={changed}
                                        disabled
                                        onClick={toggleEditing}
                                    >
                                        {editingSource ? editLabel : 'Edit'}
                                    </button>
                                </span>
                            }
                            collapsible={false}
                            editing={false}
                            disclaimer={disclaimer}
                            className={styles.list}
                        >
                            {sources.map((source) => (
                                <SourceRow
                                    key={source.key}
                                    source={source}
                                    selected={source.key === shownKey}
                                    identical={
                                        source.key !== shownKey &&
                                        !!source.value &&
                                        source.value === active?.value
                                    }
                                    editing={editingSource}
                                    renderValue={renderValue}
                                    onSelect={() => setDraftKey(source.key)}
                                />
                            ))}
                        </List>
                    </div>
                )}

                {history && (
                    <div className={styles.section}>
                        <List
                            title="Recent Changes"
                            collapsible={false}
                            editing={false}
                            disclaimer={
                                sources.length > 0 ? undefined : disclaimer
                            }
                            className={styles.list}
                        >
                            {history.length === 0 ? (
                                <ListRow label="No changes yet" muted />
                            ) : (
                                history.map((entry) => (
                                    <NavigationRow
                                        key={entry.update.historyId}
                                        label={
                                            <span
                                                className={styles.historyEntry}
                                            >
                                                <UpdaterAvatar
                                                    whoId={
                                                        entry.update
                                                            .historyWhoUpdatedId
                                                    }
                                                    size={18}
                                                    showName
                                                />
                                                <span
                                                    className={
                                                        styles.historyDetail
                                                    }
                                                >
                                                    {renderValue(entry.value)}
                                                </span>
                                            </span>
                                        }
                                        value={
                                            <span className={styles.dateTag}>
                                                {formatRecentChange(
                                                    entry.update
                                                        .historyWhenUpdatedUtc
                                                )}
                                            </span>
                                        }
                                        onClick={() => {
                                            setDetail(entry)
                                            setPushed(true)
                                        }}
                                    />
                                ))
                            )}
                        </List>
                    </div>
                )}
            </div>
            <div className={cn(styles.page, styles.detail)}>
                {detail && (
                    <HistoryDetail
                        entry={detail}
                        label={label}
                        previousValue={previousValue}
                        renderValue={renderValue}
                        onBack={() => setPushed(false)}
                    />
                )}
            </div>
        </div>
    )
}

type Snapshot = Omit<
    UserHistoryEntry,
    | 'historyId'
    | 'historyType'
    | 'historyDataSource'
    | 'historyWhoUpdatedId'
    | 'historyWhenUpdatedUtc'
>
type Read = (snapshot: Snapshot) => string | undefined
type Donor = NonNullable<User['donors']>[number]

export const yesNo = (value?: boolean | null) =>
    value == null ? undefined : value ? 'Yes' : 'No'

const formatTimestamp = (value?: Date | null) =>
    value?.toLocaleDateString([], {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    })

const formatPhoneValue = (value?: string | null) =>
    value ? formatPhone(value) : undefined

const formatBirthdate = (value?: Date | null) => {
    const iso = dateService.toISODateString(value)
    return iso
        ? new Date(iso).toLocaleDateString([], {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
          })
        : undefined
}

const discordUsernames: Read = (snapshot) =>
    snapshot.discordUsers?.length
        ? snapshot.discordUsers.map(({ username }) => `@${username}`).join(', ')
        : undefined

const donorDiscord = (donor: Donor) => {
    const answer = donor.contributions
        ?.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .flatMap((contribution) => contribution.customFields)
        .find((field) => field.answer.trim())
        ?.answer.trim()
    return answer ? `@${normalizeDiscordHandle(answer)}` : undefined
}

const describeWith =
    (noun: string, read: Read): DescribeChange =>
    (update, previous) => {
        const value = read(update)
        if (!value || value === (previous && read(previous))) return undefined

        return { label: `${noun} ${previous ? 'Changed' : 'Set'}`, value }
    }

const withDonor =
    (read: Read, readDonor: (donor: Donor) => string | undefined) =>
    (user: User): FieldSource[] => {
        const donor = user.donors?.[0]
        return [
            { key: 'user', label: 'User', value: read(user) },
            { key: 'donor', label: 'Donor', value: donor && readDonor(donor) },
        ]
    }

export interface InfoProps {
    user: User
    value?: string
    onSave?: () => void
}

interface InfoConfig {
    label: string
    read: Read
    sources?: ((user: User) => FieldSource[]) | false
    history?: false
    description: string
    sections?: (user: User) => ReactNode
    renderValue?: RenderValue
}

function ConfiguredInfo({
    config,
    user,
    value,
    onSave,
}: InfoProps & { config: InfoConfig }) {
    const { label, read } = config
    const sources =
        config.sources === false
            ? []
            : (config.sources?.(user) ?? [
                  { key: 'user', label: 'User', value: value ?? read(user) },
              ])

    return (
        <FieldInfo
            user={user}
            label={label}
            sources={sources}
            describeChange={
                config.history === false ? undefined : describeWith(label, read)
            }
            previousValue={read}
            renderValue={config.renderValue}
            disclaimer={config.description}
            onSave={onSave}
        >
            {config.sections?.(user)}
        </FieldInfo>
    )
}

const defineInfo = (config: InfoConfig) => {
    const Info = (props: InfoProps) => (
        <ConfiguredInfo config={config} {...props} />
    )
    Info.displayName = `${config.label.replace(/\s/g, '')}Info`
    return Info
}

export const NameInfo = defineInfo({
    label: 'Name',
    read: (snapshot) => joinName(snapshot.firstName, snapshot.lastName),
    sources: withDonor(
        (snapshot) => joinName(snapshot.firstName, snapshot.lastName),
        (donor) => joinName(donor.firstname, donor.lastname)
    ),
    description:
        "The member's preferred first and last name. This is sourced from the member's account, or from the name on their linked ActBlue donor record.",
})

export const PronounsInfo = defineInfo({
    label: 'Pronouns',
    read: (snapshot) => snapshot.preferredPronouns ?? undefined,
    description:
        'How the member wants to be referred to. Set by the member on their account or by an organizer during memberbanking.',
})

export const DiscordInfo = defineInfo({
    label: 'Discord',
    read: discordUsernames,
    sources: withDonor(discordUsernames, donorDiscord),
    description:
        'The Discord Username of the member. Sourced from the attached Discord Account, or from the handle they entered in ActBlue when becoming a Dues Paying Member.',
})

export const PhoneInfo = defineInfo({
    label: 'Phone',
    read: (snapshot) => formatPhoneValue(snapshot.phone),
    sources: withDonor(
        (snapshot) => formatPhoneValue(snapshot.phone),
        (donor) => formatPhoneValue(donor.phone)
    ),
    description:
        'Required to join the Discord Server, phone number is sourced from the either the intake form/account page or their linked ActBlue.',
})

export const EmailInfo = defineInfo({
    label: 'Email',
    read: (snapshot) => snapshot.email ?? undefined,
    sources: (user) => [
        ...withDonor(
            (snapshot) => snapshot.email ?? undefined,
            (donor) => donor.email
        )(user),
        {
            key: 'discord',
            label: 'Discord',
            value: user.discordUsers?.[0]?.email ?? undefined,
        },
    ],
    description:
        "Sourced from the member's account, their linked ActBlue donor record, or their Discord account.",
})

export const AddressInfo = defineInfo({
    label: 'Address',
    read: (snapshot) => formatUserAddress(snapshot.address),
    sources: withDonor(
        (snapshot) => formatUserAddress(snapshot.address),
        (donor) =>
            formatUserAddress({
                addressLine1: donor.addr1,
                addressLine2: null,
                city: donor.city,
                county: null,
                state: donor.state,
                zip: donor.zip,
            })
    ),
    description:
        "Comes from the member's account or the billing address on their linked ActBlue donor record. Used to place them in a state and county and to ship membership benefits.",
})

export const DateOfBirthInfo = defineInfo({
    label: 'Date of Birth',
    read: (snapshot) => formatBirthdate(snapshot.birthdate),
    description:
        "Entered by the member during signup. Used to calculate their age and confirm they're old enough to join.",
})

export const AgeInfo = defineInfo({
    label: 'Age',
    read: (snapshot) =>
        snapshot.birthdate
            ? dateService.getAge(snapshot.birthdate)?.toString()
            : undefined,
    description:
        "Calculated from the member's date of birth. Changes whenever their date of birth is updated.",
})

export const AccountCreatedInfo = defineInfo({
    label: 'Account Created',
    read: (snapshot) => formatTimestamp(snapshot.createdAtUtc),
    history: false,
    description:
        'Date the member first created their account on the PV website.',
})

const VERIFICATION_STATUS_RULES: Record<VerificationStatus, string[]> = {
    [VerificationStatus.VERIFIED_PLUS]: [
        'Everything in Verified',
        'Linked ActBlue donor with name, Discord and address confirmed on their membership',
    ],
    [VerificationStatus.VERIFIED]: [
        'Everything in Partially Verified',
        'Street address and city',
    ],
    [VerificationStatus.PARTIALLY_VERIFIED]: [
        'First and last name',
        'Linked Discord account',
        'Phone number confirmed by text',
        'Email',
        'Date of birth',
        'ZIP code and state, with the ZIP in that state',
    ],
    [VerificationStatus.UNVERIFIED]: [
        'Missing any Partially Verified requirement',
    ],
}

export function VerificationStatusInfo({ user }: InfoProps) {
    return (
        <div className={styles.stack}>
            <div className={styles.page}>
                <div className={styles.section}>
                    <List
                        title="Statuses"
                        collapsible={false}
                        editing={false}
                        disclaimer="Updated automatically whenever the member's details change."
                        className={styles.list}
                    >
                        {[...verificationStatusOptions]
                            .reverse()
                            .map((option) => (
                                <div
                                    key={option.value}
                                    className={styles.statusRow}
                                    data-current={
                                        option.value === user.verificationStatus
                                    }
                                >
                                    <span className={styles.statusName}>
                                        {renderStatusBadge(option.value)}
                                        {option.label}
                                        {option.value ===
                                            user.verificationStatus && (
                                            <span className={styles.dateTag}>
                                                Current
                                            </span>
                                        )}
                                    </span>
                                    <ul className={styles.statusRules}>
                                        {VERIFICATION_STATUS_RULES[
                                            option.value
                                        ].map((rule) => (
                                            <li key={rule}>{rule}</li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                    </List>
                </div>
            </div>
        </div>
    )
}

export const AliasesInfo = defineInfo({
    label: 'Aliases',
    read: (snapshot) =>
        snapshot.aliases?.length ? snapshot.aliases.join(', ') : undefined,
    sources: false,
    description:
        'Aliases are searchable. Add an alias to a member to make them easier to find.',
})

export const DiscordUsernameInfo = defineInfo({
    label: 'Discord Username',
    read: discordUsernames,
    sources: withDonor(discordUsernames, donorDiscord),
    description:
        'The username on the Discord account linked to this member, or the handle they entered on an ActBlue membership contribution.',
})

export const ServerNicknameInfo = defineInfo({
    label: 'Server Nickname',
    read: () => undefined,
    description:
        "The member's nickname inside the Discord server. Not available yet.",
})

export const DiscordIdInfo = defineInfo({
    label: 'Discord ID',
    read: (snapshot) => snapshot.discordUsers?.[0]?.id,
    description:
        "Discord's permanent ID for the member's linked account. Set when they link Discord and stays the same if they change usernames.",
})

export const DiscordEmailInfo = defineInfo({
    label: 'Discord Email',
    read: (snapshot) => snapshot.discordUsers?.[0]?.email ?? undefined,
    description:
        "The email on the member's Discord account, provided by Discord when they link it.",
})

export const CurrentlyInServerInfo = defineInfo({
    label: 'Currently In Server',
    read: () => undefined,
    sources: false,
    description:
        'Checked live against the Discord server each time this member is opened.',
})

export const JoinedServerInfo = defineInfo({
    label: 'Joined Server',
    read: (snapshot) => formatTimestamp(snapshot.joinedAtUtc),
    description: 'Recorded when the member joined the Discord server.',
})

export const DuesPayingMemberInfo = defineInfo({
    label: 'Dues Paying Member',
    read: (snapshot) => yesNo(snapshot.duesPayingMember),
    sources: withDonor(
        (snapshot) => yesNo(snapshot.duesPayingMember),
        (donor) => yesNo(donor.membershipData?.duesPayingMember)
    ),
    description:
        "Comes from the member's account or their linked donor's membership record. Set when they make a dues-paying membership contribution.",
})

export const HasActiveRecurringInfo = defineInfo({
    label: 'Has Active Recurring',
    read: () => undefined,
    description:
        "Calculated from the member's linked ActBlue contributions. Yes when they have a recurring contribution that hasn't ended.",
})

export const MembershipBenefitsInfo = defineInfo({
    label: 'Membership Benefits',
    read: (snapshot) => yesNo(snapshot.membershipBenefitEligible),
    sources: withDonor(
        (snapshot) => yesNo(snapshot.membershipBenefitEligible),
        (donor) => yesNo(donor.membershipData?.membershipBenefitEligible)
    ),
    description:
        "Comes from the member's account or their linked donor's membership record. Decides whether they receive a membership card and merch.",
})

export const ShirtSizeInfo = defineInfo({
    label: 'Shirt Size',
    read: (snapshot) => snapshot.shirtSize ?? undefined,
    sources: withDonor(
        (snapshot) => snapshot.shirtSize ?? undefined,
        (donor) => donor.membershipData?.shirtSize ?? undefined
    ),
    description:
        "Comes from the member's account or their linked donor's membership record. Used when shipping membership merch.",
    renderValue: (value) => renderShirtSizeTag(value as ShirtSize),
    sections: (user) => (
        <div className={styles.section}>
            <List
                title="Sizes"
                collapsible={false}
                editing={false}
                className={styles.list}
            >
                {shirtSizeOptions.map((option) => (
                    <div
                        key={option.value}
                        className={styles.statusRow}
                        data-current={option.value === user.shirtSize}
                    >
                        <span className={styles.statusName}>
                            {renderShirtSizeTag(option.value)}
                            {option.label}
                            {option.value === user.shirtSize && (
                                <span className={styles.dateTag}>Current</span>
                            )}
                        </span>
                    </div>
                ))}
            </List>
        </div>
    ),
})

export const VerifiedInfo = defineInfo({
    label: 'Verified',
    read: (snapshot) => yesNo(snapshot.verified),
    description:
        'Set once the member confirms their phone number with a text message code during signup.',
})

export const OnboardingStageInfo = defineInfo({
    label: 'Onboarding Stage',
    read: (snapshot) => snapshot.onboardingStage,
    description:
        'Where the member is in signup. Updated automatically as they complete each step.',
})

export const AccountStatusCreatedInfo = AccountCreatedInfo

export const CompletedSignupInfo = defineInfo({
    label: 'Completed Signup',
    read: (snapshot) => formatTimestamp(snapshot.completedIntakeUtc),
    description: 'Recorded when the member finished every signup step.',
})

export const JoinedDiscordServerInfo = defineInfo({
    label: 'Joined Discord Server',
    read: (snapshot) => formatTimestamp(snapshot.joinedAtUtc),
    description: 'Recorded when the member joined the Discord server.',
})

export const AcceptedAlertsInfo = defineInfo({
    label: 'Accepted Alerts',
    read: (snapshot) => yesNo(snapshot.acceptedAlerts),
    description:
        'Whether the member opted in to receive alerts. Set by the member during signup.',
})
