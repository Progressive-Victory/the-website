'use client'

import InteractiveThreeCard from '../../home/MemberBanner'
import { AccountInfoForm } from '../AccountInfoForm'
import { ConfirmModal, NameDraft } from './ConfirmModal'
import styles from '@/app/account/account.module.css'
import { DiscordAvatar } from '@/components/common'
import { BaseButton } from '@/components/common/buttons/Button'
import formStyles from '@/components/common/forms/Form.module.css'
import formFieldStyles from '@/components/common/forms/FormField.module.css'
import { cn, memberFacingDeliverableLabel } from '@/util'
import { useFetch } from '@/util/hooks'
import { skipToken, useQuery } from '@tanstack/react-query'
import { User } from 'pv-contracts/data'
import { zDiscordUserIsInServerResponse } from 'pv-contracts/responses'
import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { IoClose } from 'react-icons/io5'

interface AccountDetailsSectionProps {
    userData: User
    canAccessDashboard: boolean
    handleSignOut: () => void
    onSave: (user: User) => void | Promise<void>
    donorLinkError: Error | null
    isLinking?: boolean
    onDonorLinkSubmit: (donorLinkForm: {
        donorEmail: string
        orderId: string
    }) => Promise<void>
}

export function AccountDetailsSection({
    userData,
    canAccessDashboard,
    handleSignOut,
    onSave,
    donorLinkError,
    isLinking = false,
    onDonorLinkSubmit,
}: AccountDetailsSectionProps) {
    const { ready, onGet } = useFetch()
    const discordUserId = userData.discordUsers?.[0]?.id ?? null

    const isInServerResult = useQuery({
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

    const normalizeEmail = (value?: string | null) =>
        (value ?? '').trim().toLowerCase()

    const now = new Date()

    const isActiveRecurringContribution = (
        createdAt: Date,
        recurringPeriod?: string | null,
        recurringDuration?: number | null
    ) => {
        if ((recurringDuration ?? -1) < 0) return true

        const expiresAt = new Date(createdAt)
        if ((recurringPeriod ?? '').toLowerCase() === 'weekly') {
            expiresAt.setDate(
                expiresAt.getDate() + (recurringDuration ?? 0) * 7
            )
        } else {
            expiresAt.setMonth(expiresAt.getMonth() + (recurringDuration ?? 0))
        }

        return expiresAt > now
    }

    const hasActiveRecurringContribution =
        userData.donors?.some((donor) =>
            (donor.contributions ?? []).some((contribution) => {
                return (
                    contribution.isRecurring &&
                    isActiveRecurringContribution(
                        contribution.createdAt,
                        contribution.recurringPeriod,
                        contribution.recurringDuration
                    )
                )
            })
        ) ?? false

    const [donorLinkForm, setDonorLinkForm] = useState({
        donorEmail: '',
        orderId: '',
    })
    const [linkFormError, setLinkFormError] = useState<string>()
    const [showDonorLinkForm, setShowDonorLinkForm] = useState(false)
    const [pendingLinkEmail, setPendingLinkEmail] = useState<string | null>(
        null
    )
    const [showAddressConfirmModal, setShowAddressConfirmModal] =
        useState(false)
    const [matchedDonorEmail, setMatchedDonorEmail] = useState<string | null>(
        null
    )
    const [addressDraft, setAddressDraft] = useState({ ...userData.address })
    const [nameDraft, setNameDraft] = useState<NameDraft>({
        firstName: userData.firstName ?? '',
        lastName: userData.lastName ?? '',
        phone: userData.phone ?? '',
        shirtSize: userData.shirtSize ?? null,
    })
    const userHasDonor = !!userData.donors?.length

    /**
     * The pendingLinkEmail will be set for one render during which the
     * matchedDonor field can be populated from the donors list.
     * Once populated, the address relevant state will update and the
     * pendingLinkEmail will be cleared, thus clearing the matched donor.
     * This will open the address modal.
     *
     * This system isn't currently used.
     * TODO: Resolve Lint error once this is made functional.
     * */
    useEffect(() => {
        if (!pendingLinkEmail) return

        const matchedDonor = userData.donors?.find(
            (donor) => normalizeEmail(donor.email) === pendingLinkEmail
        )
        if (!matchedDonor) return

        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAddressDraft({
            ...userData.address,
            addressLine1: matchedDonor.addr1 ?? userData.address.addressLine1,
            city: matchedDonor.city ?? userData.address.city,
            state: matchedDonor.state ?? userData.address.state,
            zip: matchedDonor.zip ?? userData.address.zip,
        })
        setMatchedDonorEmail(matchedDonor.email)
        setShowDonorLinkForm(false)
        setShowAddressConfirmModal(true)
        setPendingLinkEmail(null)
    }, [pendingLinkEmail, userData.address, userData.donors])

    const handleChangeDonorEmail = (e: ChangeEvent<HTMLInputElement>) => {
        setDonorLinkForm({
            ...donorLinkForm,
            donorEmail: e.target.value,
        })
    }

    const handleChangeOrderId = (e: ChangeEvent<HTMLInputElement>) => {
        setDonorLinkForm({
            ...donorLinkForm,
            orderId: e.target.value,
        })
    }

    const submitLinkForm = (e: FormEvent) => {
        e.preventDefault()

        const donorEmail = donorLinkForm.donorEmail.trim()
        const orderId = donorLinkForm.orderId.trim()

        if (!donorEmail) return setLinkFormError('Donor email is required.')
        if (!orderId) return setLinkFormError('Order ID is required.')

        setLinkFormError(undefined)
        onDonorLinkSubmit({
            donorEmail,
            orderId,
        })
            .then(() => {
                setShowDonorLinkForm(false)
                setShowAddressConfirmModal(true)
            })
            .catch(() => {
                // mutation error takes precedence
                setLinkFormError('')
            })
    }

    const renderDonorLinkForm = () => {
        return (
            <form
                className={cn(
                    styles.linkActBlueFormContainer,
                    styles.detailsLinkForm
                )}
                onSubmit={submitLinkForm}
            >
                <div
                    className={cn(
                        styles.linkActBlueFormInputContainer,
                        styles.detailsLinkFormInputs
                    )}
                >
                    <label>
                        <span className={formFieldStyles.fieldLabel}>
                            Email Address
                        </span>
                        <input
                            className={formFieldStyles.textField}
                            value={donorLinkForm.donorEmail}
                            onChange={handleChangeDonorEmail}
                        />
                    </label>
                    <label>
                        <span className={formFieldStyles.fieldLabel}>
                            ActBlue Order Number
                        </span>
                        <input
                            className={formFieldStyles.textField}
                            value={donorLinkForm.orderId}
                            onChange={handleChangeOrderId}
                        />
                    </label>
                </div>
                {(donorLinkError ?? linkFormError) && (
                    <span className={styles.linkActBlueFormErrorText}>
                        {donorLinkError?.message ?? linkFormError}
                    </span>
                )}
                <div className={styles.detailsLinkSubmitRow}>
                    <button type="submit" className={formStyles.button}>
                        Link
                    </button>
                </div>
            </form>
        )
    }

    const showLinkForm = !userHasDonor && showDonorLinkForm

    const renderHeaderActions = () => (
        <div className={styles.headerActions}>
            {canAccessDashboard ? (
                <BaseButton
                    label="Volunteer Dashboard"
                    href="/volunteer_dashboard?from=welcome"
                    className={styles.secondaryButton}
                />
            ) : isInServerResult.data?.isInServer === false ? (
                <BaseButton
                    label="Join Community"
                    href="/volunteer"
                    className={styles.secondaryButton}
                />
            ) : null}
            <BaseButton
                label="Sign Out"
                onClick={handleSignOut}
                className={styles.primaryButton}
            />
        </div>
    )

    const renderLinkPanel = () => (
        <>
            <div className={styles.detailsLinkFormHeader}>
                <div className={styles.detailsLinkFormCopy}>
                    <p className={styles.detailsAlreadyMemberText}>
                        Connect your ActBlue account
                    </p>
                    <p className={styles.detailsLinkFormSubtitle}>
                        <span className={styles.detailsLinkFormAlertText}>
                            Check the email you used to donate or log into
                            ACTBLUE
                        </span>{' '}
                        to find and paste the order number of any donation to PV
                        so we can link your account and ship your card.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setShowDonorLinkForm(false)}
                    className={styles.detailsCloseButton}
                    aria-label="Close connect ActBlue form"
                >
                    <IoClose size={20} />
                </button>
            </div>
            {renderDonorLinkForm()}
        </>
    )

    const renderMembershipCta = () => (
        <div className={styles.detailsMembershipCta}>
            <div className={styles.detailsMembershipCopy}>
                <h3 className={styles.detailsMembershipHeading}>
                    Dues Paying Membership
                </h3>
                <p className={styles.detailsMembershipSubtitle}>
                    Get your membership card
                </p>
            </div>
            <BaseButton
                href={
                    discordUserId
                        ? `https://secure.actblue.com/donate/pvmember?refcode=Account%20Page&refcode2=${discordUserId}`
                        : 'https://secure.actblue.com/donate/pvmember?refcode=Account%20Page'
                }
                label="Become a Member"
                className={styles.primaryButton}
            />
        </div>
    )

    const renderMembershipStatus = () => (
        <div className={styles.detailsMembershipStatusPanel}>
            {userData.duesPayingMember && hasActiveRecurringContribution ? (
                <>
                    <div className={formFieldStyles.fieldHeader}>
                        <span className={formFieldStyles.fieldLabel}>
                            Membership Card Status
                        </span>
                        <div className={formFieldStyles.fieldValue}>
                            <div className={formFieldStyles.readonly}>
                                <span className={styles.statusTag}>
                                    {memberFacingDeliverableLabel(
                                        userData.membershipCardStatus
                                    )}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className={formFieldStyles.fieldHeader}></div>
                </>
            ) : (
                <>
                    <div className={styles.membershipStatusIndicatorContainer}>
                        <span>Dues Paying Member:</span>
                        <div>
                            <div className={styles.membershipStatus}>
                                {userData.duesPayingMember ? 'Yes' : 'No'}
                            </div>
                        </div>
                    </div>
                    <p className={styles.membershipStatusManualNotice}>
                        If it remains incorrect, please{' '}
                        <a
                            href="https://www.progressivevictory.win/membership_support"
                            className={styles.membershipStatusManualNoticeLink}
                        >
                            click here
                        </a>{' '}
                        for support.
                    </p>
                </>
            )}
        </div>
    )

    const renderConnectCta = () => (
        <div
            className={cn(
                styles.detailsMembershipCta,
                styles.detailsConnectCta
            )}
        >
            <div className={styles.detailsMembershipCopy}>
                <p className={styles.detailsAlreadyMemberText}>
                    Already a member?
                </p>
                <p className={styles.detailsConnectSubtitle}>
                    Connect your ActBlue to check the status of your membership
                    benefits
                </p>
            </div>
            <BaseButton
                label={isLinking ? 'Linking...' : 'Link ActBlue'}
                disabled={isLinking}
                onClick={() => setShowDonorLinkForm(true)}
                className={cn(styles.secondaryButton, styles.buttonHover)}
            />
        </div>
    )

    const renderCardColumn = () => {
        if (showLinkForm) return renderLinkPanel()
        return (
            <>
                {userHasDonor && hasActiveRecurringContribution ? null : (
                    <>
                        {renderMembershipCta()}
                        <div className={styles.cardColumnInner}>
                            <InteractiveThreeCard
                                dynamic
                                backImage="/images/membercard_back.png"
                            />
                        </div>
                    </>
                )}
                {userHasDonor ? renderMembershipStatus() : renderConnectCta()}
            </>
        )
    }

    const renderAccountInfoForm = () => {
        const discord = userData.discordUsers?.[0]
        return (
            <AccountInfoForm
                user={userData}
                onSave={onSave}
                hasMatchedDonor={userHasDonor}
                subtitle={
                    discord?.username ? `@${discord.username}` : undefined
                }
                avatar={
                    <DiscordAvatar
                        discordUserId={discord?.id}
                        imageId={discord?.image}
                        size={48}
                    />
                }
                title={
                    `${userData.firstName ?? ''} ${userData.lastName ?? ''}`.trim() ||
                    'Account'
                }
            />
        )
    }

    const updateAddressDraft = (
        field: 'addressLine1' | 'addressLine2' | 'city' | 'state' | 'zip',
        value: string
    ) => {
        setAddressDraft((prev) => ({
            ...prev,
            [field]: value || null,
        }))
    }

    const handleConfirmName = (draft: NameDraft) => {
        setNameDraft(draft)
    }

    const updateNameDraft = (field: keyof NameDraft, value: string) => {
        setNameDraft((prev) => ({ ...prev, [field]: value }))
    }

    const submitAddressConfirmation = (e: FormEvent) => {
        e.preventDefault()

        const shouldUseMatchedEmail = !normalizeEmail(userData.email)
        const normalizeText = (value?: string | null) => {
            const trimmed = value?.trim() ?? ''
            return trimmed.length ? trimmed : null
        }
        const normalizedZipDigits = (addressDraft.zip ?? '')
            .replace(/\D/g, '')
            .slice(-5)
        const normalizedZip = normalizedZipDigits
            ? normalizedZipDigits.padStart(5, '0')
            : null

        void (async () => {
            await onSave({
                ...userData,
                firstName: nameDraft.firstName,
                lastName: nameDraft.lastName,
                phone: nameDraft.phone || null,
                shirtSize: nameDraft.shirtSize,
                email: shouldUseMatchedEmail
                    ? (matchedDonorEmail ?? userData.email)
                    : userData.email,
                address: {
                    ...userData.address,
                    addressLine1: normalizeText(addressDraft.addressLine1),
                    addressLine2: normalizeText(addressDraft.addressLine2),
                    city: normalizeText(addressDraft.city),
                    state:
                        normalizeText(addressDraft.state)?.toUpperCase() ??
                        null,
                    zip: normalizedZip,
                },
            })
            await onDonorLinkSubmit(donorLinkForm)
        })()

        setShowAddressConfirmModal(false)
        setMatchedDonorEmail(null)
    }

    return (
        <section className={styles.content}>
            <header className={styles.contentHeader}>
                <div className={styles.headerTopRow}>
                    <div className={styles.headerTextBlock}>
                        <p className={styles.pageTitle}>Account Dashboard</p>

                        <p className={styles.pageSubtitle}>
                            View and update your personal account information.
                            We use this info to create and ship membership
                            cards.
                        </p>
                    </div>
                    {renderHeaderActions()}
                </div>
            </header>

            <div className={styles.contentPanel}>
                <div
                    className={cn(styles.contentRow, styles.detailsContentRow)}
                >
                    <div
                        className={cn(
                            styles.contentBackground,
                            styles.detailsCardPanel,
                            !userHasDonor &&
                                showDonorLinkForm &&
                                styles.detailsCardPanelLockedHeight
                        )}
                    >
                        <div
                            className={cn(
                                styles.cardColumn,
                                styles.detailsCardColumn,
                                styles.detailsCardMobileLast
                            )}
                        >
                            {renderCardColumn()}
                        </div>
                    </div>

                    <div className={styles.detailsFormPanel}>
                        {renderAccountInfoForm()}
                    </div>
                </div>
            </div>

            <ConfirmModal
                isOpen={showAddressConfirmModal}
                nameDraft={nameDraft}
                addressDraft={addressDraft}
                onClose={() => setShowAddressConfirmModal(false)}
                onSubmitAddress={submitAddressConfirmation}
                onConfirmName={handleConfirmName}
                onChangeNameDraft={updateNameDraft}
                onChangeAddressDraft={updateAddressDraft}
            />
        </section>
    )
}
