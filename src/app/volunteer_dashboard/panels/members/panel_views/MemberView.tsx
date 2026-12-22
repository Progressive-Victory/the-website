'use client'

import tags from '../../membership/components/Tags.module.css'
import { shirtSizeClass } from '../../membership/membershipCells'
import * as Info from '../info'
import styles from '../page.module.css'
import {
    AddList,
    AddressRow,
    DateRow,
    List,
    ListRow,
    NameRow,
    PhoneRow,
    PickerRow,
    TextRow,
    ListBreak,
    MultiSelectRow,
    ToggleRow,
    type ListRowOption,
} from '@/components/common'
import { Form, FormState } from '@/components/common/forms'
import { VerifiedBadgeIcon } from '@/components/common/icons/VerifiedBadgeIcon'
import {
    pronounOptionsWith,
    shirtSizeOptions,
    verificationStatusOptions,
} from '@/models'
import { dateService } from '@/services'
import { cn } from '@/util'
import { useFetch } from '@/util/hooks'
import { skipToken, useQuery } from '@tanstack/react-query'
import {
    Location,
    Position,
    Role,
    ShirtSize,
    UpdateHistory,
    User,
    VerificationStatus,
} from 'pv-contracts/data'
import { zDiscordUserIsInServerResponse } from 'pv-contracts/responses'
import type { ComponentType } from 'react'

const shirtSizePickerOptions = [
    { value: '', label: 'None' },
    ...shirtSizeOptions,
]

const calcFutureDate = (
    initialTime: Date,
    period: 'weekly' | 'monthly',
    duration: number
) => {
    switch (period) {
        case 'weekly':
            return new Date(
                initialTime.getTime() +
                    new Date(duration * 7 * 24 * 60 * 60 * 1000).getTime()
            )
        case 'monthly':
            initialTime.setMonth(initialTime.getMonth())
            return initialTime
    }
}

const hasActiveRecurring = (form: User): boolean =>
    (form.donors ?? []).some((donor) =>
        (donor.contributions ?? []).some(
            (contribution) =>
                contribution.isRecurring &&
                ((contribution.recurringDuration ?? 1) < 0 ||
                    calcFutureDate(
                        contribution.createdAt,
                        contribution.recurringPeriod as 'weekly' | 'monthly',
                        contribution.recurringDuration ?? 1
                    ) > new Date())
        )
    )

const toListItem = ({ id, name }: { id: number; name: string }) => ({
    id,
    label: name,
})

const VERIFICATION_STATUS_TAGS: Record<VerificationStatus, string> = {
    [VerificationStatus.UNVERIFIED]: tags.tagGray,
    [VerificationStatus.PARTIALLY_VERIFIED]: tags.tagGreen,
    [VerificationStatus.VERIFIED]: tags.tagLightBlue,
    [VerificationStatus.VERIFIED_PLUS]: tags.tagPurple,
}

const renderVerificationStatusTag = (status?: VerificationStatus) =>
    status && (
        <span
            className={cn(
                tags.tag,
                styles.statusTag,
                VERIFICATION_STATUS_TAGS[status]
            )}
        >
            {
                verificationStatusOptions.find(
                    (option) => option.value === status
                )?.label
            }
        </span>
    )

const accountDateFormat: Intl.DateTimeFormatOptions = {
    dateStyle: 'long',
    timeStyle: 'medium',
}

const renderShirtSizeTag = (option: ListRowOption) => (
    <span
        className={cn(
            tags.tag,
            styles.statusTag,
            shirtSizeClass[option.value as ShirtSize]
        )}
    >
        {option.label}
    </span>
)

export interface MemberViewProps {
    selectedId: number
    user: User
    selectedHistory: UpdateHistory<User> | null

    setFormState?: (next: FormState<User> | null) => void

    saving: boolean
    editing: boolean
    isInvalid: boolean
    roles: Role[]
    /** Every position, offered by the Positions add list. */
    positions: Position[]
    location?: Location | null
    invalidZip?: string | null

    makeFormTitle: (user: User) => string
    handleSave?: (user: User) => void
    showRowIcons?: boolean
}

export function MemberView({
    selectedId,
    user,
    selectedHistory,
    setFormState,
    saving,
    isInvalid,
    positions,
    location,
    invalidZip,
    makeFormTitle,
    handleSave,
    showRowIcons = false,
}: MemberViewProps) {
    const availablePronouns = pronounOptionsWith(
        (selectedHistory ?? user).preferredPronouns
    )

    const { ready, onGet } = useFetch()
    const discordUserId = user.discordUsers?.[0]?.id ?? null
    const isInServerQuery = useQuery({
        queryKey: [`/discordUsers/${discordUserId}/isInServer`],
        queryFn:
            ready && discordUserId != null
                ? ({ signal }) =>
                      onGet(
                          '/discordUsers/:discordUserId/isInServer',
                          zDiscordUserIsInServerResponse,
                          { params: { discordUserId }, signal }
                      )
                : skipToken,
    })

    const infoDetails = (
        Details: ComponentType<Info.InfoProps>,
        value?: string
    ) =>
        function InfoDetails({ closeDropdown }: { closeDropdown: () => void }) {
            return <Details user={user} value={value} onSave={closeDropdown} />
        }

    return (
        <Form<User>
            key={selectedId}
            form={selectedHistory ?? user}
            title={makeFormTitle(user)}
            readonly={selectedHistory != null}
            saving={saving}
            isInvalid={isInvalid}
            onUpdate={setFormState}
            onSave={handleSave}
        >
            <List title="Member Details" showIcons={showRowIcons}>
                <NameRow
                    label="Name"
                    // sublabel="First and last name"
                    iconLabel
                    // iconLabelAlign="center"
                    details={infoDetails(Info.NameInfo)}
                />
                <PickerRow
                    label="Pronouns"
                    iconLabel
                    getter={(form: User) => form.preferredPronouns ?? ''}
                    setter={(form: User, value) => ({
                        ...form,
                        preferredPronouns: value ? String(value) : null,
                    })}
                    options={availablePronouns}
                    details={infoDetails(Info.PronounsInfo)}
                />
                <ListBreak />
                <TextRow
                    label="Discord"
                    iconLabel
                    getter={(form: User) =>
                        (form.discordUsers ?? [])
                            .map(({ username }) => `@${username}`)
                            .join(', ')
                    }
                    readOnly
                    details={infoDetails(Info.DiscordInfo)}
                />
                <PhoneRow
                    label="Phone"
                    iconLabel
                    field="phone"
                    indicator="required"
                    details={infoDetails(Info.PhoneInfo)}
                />
                <TextRow
                    label="Email"
                    iconLabel
                    field="email"
                    indicator="required"
                    details={infoDetails(Info.EmailInfo)}
                />
                <ListBreak />
                <AddressRow
                    label="Address"
                    iconLabel
                    indicator="partiallyRequired"
                    showCounty
                    location={location}
                    invalidZip={invalidZip}
                    getter={(form: User) => form.address}
                    setter={(form: User, address) => ({
                        ...form,
                        address: { ...form.address, ...address },
                    })}
                    validator={(address) =>
                        !!address?.state?.trim() || address?.zip?.length === 5
                    }
                    details={infoDetails(Info.AddressInfo)}
                />
                <ListBreak />
                <DateRow
                    label="Date of Birth"
                    iconLabel
                    getter={(form: User) =>
                        dateService.fromISODateString(form.birthdate)
                    }
                    setter={(form: User, date) => ({
                        ...form,
                        birthdate: date,
                    })}
                    details={infoDetails(Info.DateOfBirthInfo)}
                />
                <TextRow
                    label="Age"
                    iconLabel
                    getter={(form: User) =>
                        dateService.isValid(form.birthdate)
                            ? dateService.getAge(form.birthdate!)?.toString()
                            : null
                    }
                    readOnly
                    details={infoDetails(Info.AgeInfo)}
                />
                <ListBreak />
                <DateRow
                    label="Account Created"
                    iconLabel
                    field="createdAtUtc"
                    dateFormat={accountDateFormat}
                    readOnly
                    details={infoDetails(Info.AccountCreatedInfo)}
                />
                <ListRow
                    label="Status"
                    iconLabel={<VerifiedBadgeIcon />}
                    value={renderVerificationStatusTag(
                        (selectedHistory ?? user).verificationStatus
                    )}
                    readOnly
                    details={infoDetails(Info.VerificationStatusInfo)}
                />
                <ListBreak />
                <MultiSelectRow
                    label="Aliases"
                    iconLabel
                    field="aliases"
                    indicator="unsupported"
                    details={infoDetails(Info.AliasesInfo)}
                />
            </List>

            <List title="Discord Information" showIcons={showRowIcons}>
                <TextRow
                    label="Discord Username"
                    iconLabel
                    getter={(form: User) =>
                        (form.discordUsers ?? [])
                            .map(({ username }) => `@${username}`)
                            .join(', ')
                    }
                    readOnly
                />
                <TextRow
                    label="Server Nickname"
                    iconLabel
                    indicator="unsupported"
                    readOnly
                />
                <ListBreak />
                <TextRow
                    label="Discord ID"
                    iconLabel
                    getter={(form: User) => form.discordUsers?.[0]?.id}
                    readOnly
                />
                <TextRow
                    label="Discord Email"
                    iconLabel
                    getter={(form: User) => form.discordUsers?.[0]?.email}
                    readOnly
                />
                <ListBreak />
                <ToggleRow
                    label="Currently In Server"
                    iconLabel
                    value={isInServerQuery.data?.isInServer}
                    readOnly
                />
                <DateRow
                    label="Joined Server"
                    iconLabel
                    field="joinedAtUtc"
                    dateFormat={accountDateFormat}
                    readOnly
                />
            </List>

            <List title="Membership" showIcons={showRowIcons}>
                <ToggleRow
                    label="Dues Paying Member"
                    iconLabel
                    field="duesPayingMember"
                    readOnly
                />
                <ToggleRow
                    label="Has Active Recurring"
                    iconLabel
                    getter={hasActiveRecurring}
                    readOnly
                />
                <ListBreak />
                <ToggleRow
                    label="Qualifies for Membership Benefits"
                    iconLabel
                    field="membershipBenefitEligible"
                    readOnly
                />
                <PickerRow
                    label="Shirt Size"
                    iconLabel
                    getter={(form: User) => form.shirtSize ?? ''}
                    setter={(form: User, value) => ({
                        ...form,
                        shirtSize: value ? (value as ShirtSize) : null,
                    })}
                    options={shirtSizePickerOptions}
                    renderValue={renderShirtSizeTag}
                    details={infoDetails(Info.ShirtSizeInfo)}
                />
            </List>

            <List
                title="Account Status"
                defaultCollapsed
                showIcons={showRowIcons}
            >
                <ToggleRow
                    label="Verified"
                    iconLabel
                    field="verified"
                    readOnly
                />
                <TextRow
                    label="Onboarding Stage"
                    iconLabel
                    field="onboardingStage"
                    readOnly
                />{' '}
                <ListBreak />
                <DateRow
                    label="Account Created"
                    iconLabel
                    field="createdAtUtc"
                    dateFormat={accountDateFormat}
                    readOnly
                />
                <DateRow
                    label="Completed Signup"
                    iconLabel
                    field="completedIntakeUtc"
                    dateFormat={accountDateFormat}
                    readOnly
                />
                <DateRow
                    label="Joined Discord Server"
                    iconLabel
                    field="joinedAtUtc"
                    dateFormat={accountDateFormat}
                    readOnly
                />
                <ListBreak />
                <ToggleRow
                    label="Accepted Alerts"
                    iconLabel
                    field="acceptedAlerts"
                    readOnly
                />
            </List>

            <AddList
                title="Positions"
                addLabel="Add Position"
                emptyLabel="No positions"
                pickerTitle="Add Position"
                pickerSubtitle="Search for a position to assign this member to."
                options={positions
                    .filter(
                        (position) =>
                            position.seats == null ||
                            position.userIds.length < position.seats ||
                            position.userIds.includes(user.id)
                    )
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((position) => ({
                        ...toListItem(position),
                        description:
                            position.seats == null
                                ? `${position.userIds.length} assigned`
                                : `${position.userIds.length} of ${position.seats} seats filled`,
                    }))}
                getter={(form: User) =>
                    (form.positions ?? []).map((position) => ({
                        ...toListItem(position),
                        href: `/volunteer_dashboard/panels/positions?positionId=${position.id}`,
                    }))
                }
                setter={(form: User, items) => ({
                    ...form,
                    positions: items
                        .map(
                            (item) =>
                                positions.find((p) => p.id === item.id) ??
                                form.positions?.find((p) => p.id === item.id)
                        )
                        .filter((position) => position != null),
                })}
            />
            {/* Commented Out Delibrately Because Roles Are Not Fully Depricated */}
            {/* <AddList
                title="Roles"
                addLabel="Add Role"
                emptyLabel="No roles"
                pickerTitle="Add Role"
                pickerSubtitle="Search for a role to give this member."
                options={roles.map(toListItem)}
                getter={(form: User) => (form.roles ?? []).map(toListItem)}
                setter={(form: User, items) => ({
                    ...form,
                    roles: items
                        .map(
                            (item) =>
                                roles.find((r) => r.id === item.id) ??
                                form.roles?.find((r) => r.id === item.id)
                        )
                        .filter((role) => role != null),
                })}
            /> */}
        </Form>
    )
}
