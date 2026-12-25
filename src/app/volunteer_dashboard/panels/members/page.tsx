'use client'

import {
    type BadgeMode,
    renderStatusBadge,
    renderVerifiedBadge,
} from './components/VerificationBadge'
import styles from './page.module.css'
import { DonorView } from './panel_views/DonorView'
import { HistoryView } from './panel_views/HistoryView'
import { MemberView } from './panel_views/MemberView'
import { MobileSidebarBackButton } from '@/app/volunteer_dashboard/layout/MobileSidebarBackButton'
import { useActiveMatchedUsers } from '@/app/volunteer_dashboard/panels/membership/hooks'
import {
    LAPSED_ELIGIBILITY_OPTIONS,
    LINKED_FILTER_OPTIONS,
    MEMBERSHIP_BENEFIT_OPTIONS,
    MEMBERSHIP_STATUS_OPTIONS,
    MEMBERSHIP_TIER_OPTIONS,
} from '@/app/volunteer_dashboard/panels/membership/membership.helpers'
import { MembershipTier } from '@/app/volunteer_dashboard/panels/membership/membership.types'
import {
    DiscordAvatar,
    DropdownMenu,
    DropdownMenuHeader,
    DropdownMenuEmpty,
    DropdownMenuList,
    DropdownMenuOptions,
    DropdownMenuSwitch,
    ListContext,
    StateView,
} from '@/components/common'
import { FormState } from '@/components/common/forms'
import { HoverTooltip } from '@/components/common/hover_tooltip/HoverTooltip'
import { VerifiedBadgeIcon } from '@/components/common/icons/VerifiedBadgeIcon'
import listRowStyles from '@/components/common/list/ListRow.module.css'
import Panel from '@/components/common/panel/Panel'
import { ProtectedPanel } from '@/components/common/panel/ProtectedPanel'
import { PanelBanner } from '@/components/common/panel/panel_components/PanelBanner'
import { SidebarBody } from '@/components/common/panel/sidebar_list/SidebarBody'
import {
    type SidebarListFieldOption,
    type SidebarListFiltersProps,
} from '@/components/common/panel/sidebar_list/SidebarList'
import { type FilterTagConfig } from '@/components/common/panel/sidebar_list/filter_tags'
import { TabBar, TabSpec } from '@/components/common/tab_bar/TabBar'
import {
    FetchError,
    PermissionIds,
    stateOptions,
    verificationStatusOptions,
} from '@/models'
import {
    useLinkDonorToUser,
    usePositionQueries,
    useUnlinkDonorFromUser,
} from '@/queries'
import { dateService } from '@/services'
import {
    cn,
    isLoadingFreshData,
    parseErrorMessage,
    DOT_SEPARATOR,
} from '@/util'
import { useCurrentUser, useFetch, usePaginatedSearch } from '@/util/hooks'
import {
    keepPreviousData,
    skipToken,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import {
    ActBlueDonor,
    Position,
    Role,
    User,
    UserProfile,
    VerificationStatus,
    zActBlueDonor,
    zLocation,
    zRole,
    zUser,
    zUserProfile,
} from 'pv-contracts/data'
import {
    SortDirection,
    UpdateUserRequest,
    zUpdateUserRequest,
} from 'pv-contracts/requests'
import { PaginatedResponse } from 'pv-contracts/responses'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
    FaUsers,
    FaUserTag,
    FaBirthdayCake,
    FaMapMarkerAlt,
    FaSitemap,
    FaUserShield,
    FaLayerGroup,
    FaLink,
    FaUserClock,
    FaGift,
    FaRegListAlt,
    FaSortAlphaDown,
} from 'react-icons/fa'
import {
    FaAddressCard,
    FaCircleCheck,
    FaClipboardUser,
    FaDollarSign,
} from 'react-icons/fa6'
import { IoEllipsisVertical } from 'react-icons/io5'
import z from 'zod'

/* eslint-disable complexity */

type MemberTabKey = 'overview' | 'donorMatching' | 'history'

const tabs: TabSpec[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'donorMatching', label: 'Donations' },
    { key: 'history', label: 'History' },
]

const LOADING_USER = {} as User

const MEMBER_FIELD_OPTIONS = [
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone Number' },
    { value: 'zip', label: 'Zip Code' },
    { value: 'county', label: 'County' },
    { value: 'city', label: 'City' },
    { value: 'state', label: 'State' },
    { value: 'preferred_name', label: 'Preferred Name' },
    { value: 'first_name', label: 'First Name' },
    { value: 'last_name', label: 'Last Name' },
    { value: 'birthdate', label: 'Birthdate' },
    { value: 'accepted_alerts', label: 'Accepted Notifications' },
    { value: 'onboarding_stage', label: 'Onboarding Stage' },
    { value: 'created_at_utc', label: 'Date Created' },
    { value: 'joined_at_utc', label: 'Date Joined Server' },
    { value: 'completed_intake_utc', label: 'Date Intake Done' },
    { value: 'aliases', label: 'Aliases' },
    { value: 'discord_usernames', label: 'Discord Usernames' },
]

const MEMBER_SORT_FIELD_OPTIONS: SidebarListFieldOption[] = [
    { value: 'full_name', label: 'Full Name', kind: 'alphabetical' },
    { value: 'last_name', label: 'Last Name', kind: 'alphabetical' },
    { value: 'birthdate', label: 'Date of Birth', kind: 'age' },
    {
        value: 'created_at_utc',
        label: 'Account Created',
        kind: 'chronological',
    },
    {
        value: 'updated_at_utc',
        label: 'Recently Edited',
        kind: 'chronological',
    },
]

const NO_STATE = 'none'

const STATUS_FILTER_OPTIONS = [...verificationStatusOptions].reverse()

const BADGE_MODE_OPTIONS: { value: BadgeMode; label: string }[] = [
    { value: 'complex', label: 'Complex' },
    { value: 'simple', label: 'Simple' },
    { value: 'off', label: 'Off' },
]

const renderVerificationLegend = (
    status: VerificationStatus,
    mode: BadgeMode
) => {
    if (mode === 'simple') return 'Verified'
    return [...verificationStatusOptions].reverse().map((option) => (
        <span
            key={option.value}
            className={cn(
                listRowStyles.legendItem,
                option.value === status && listRowStyles.legendItemActive
            )}
        >
            {renderStatusBadge(option.value)}
            {option.label}
        </span>
    ))
}

const STATE_FILTER_OPTIONS = [
    { value: NO_STATE, label: 'No State Listed' },
    ...stateOptions,
]

const AGE_FILTER_OPTIONS: {
    value: string
    label: string
    filter: { minAge?: number; maxAge?: number; hasBirthdate?: boolean }
}[] = [
    {
        value: 'none',
        label: 'No Birthdate Listed',
        filter: { hasBirthdate: false },
    },
    { value: 'under18', label: 'Under 18', filter: { maxAge: 17 } },
    { value: '18-24', label: '18 to 24', filter: { minAge: 18, maxAge: 24 } },
    { value: '25-34', label: '25 to 34', filter: { minAge: 25, maxAge: 34 } },
    { value: '35-44', label: '35 to 44', filter: { minAge: 35, maxAge: 44 } },
    { value: '45-54', label: '45 to 54', filter: { minAge: 45, maxAge: 54 } },
    { value: '55-64', label: '55 to 64', filter: { minAge: 55, maxAge: 64 } },
    { value: '65+', label: '65 and Over', filter: { minAge: 65 } },
]

const rowHeaderLetter = (name?: string | null) => {
    const letter = name?.trim().normalize('NFD').charAt(0).toUpperCase()
    if (!letter) return 'Unknown'

    return /[A-Z]/.test(letter) ? letter : '#'
}

const rowHeaderAge = (birthdate?: Date | null) => {
    const age = birthdate && dateService.getAge(birthdate)
    return age == null ? 'Unknown' : `Age ${age}`
}

const relativeDays = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

const rowHeaderDay = (date?: Date | null) => {
    if (!date) return 'Unknown'

    const today = new Date()
    const days = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000)
    if (days === 0 || days === 1) {
        const label = relativeDays.format(-days, 'day')
        return label.charAt(0).toUpperCase() + label.slice(1)
    }
    if (days > 1 && days < 7)
        return date.toLocaleDateString(undefined, { weekday: 'long' })

    return date.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year:
            date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
    })
}

const ROW_HEADER_LABELS: Partial<
    Record<string, (user: User | UserProfile) => string>
> = {
    full_name: (user) => rowHeaderLetter(user.firstName),
    last_name: (user) => rowHeaderLetter(user.lastName),
    birthdate: (user) => rowHeaderAge(user.birthdate),
    created_at_utc: (user) => rowHeaderDay(user.createdAtUtc),
    updated_at_utc: (user) =>
        rowHeaderDay('lastModifiedUtc' in user ? user.lastModifiedUtc : null),
}

const DEFAULT_MEMBERSHIP_STATUS = 'Active'

export default function Page() {
    const queryClient = useQueryClient()
    const { ready, onGet, onPatch } = useFetch()
    const navParams = useSearchParams()
    const navUserId = navParams.get('userId')

    const initialUserId = navUserId ? Number(navUserId) : null
    const [selectedId, setSelectedId] = useState<number | null>(
        Number.isFinite(initialUserId) ? initialUserId : null
    )

    const [formState, setFormState] = useState<FormState<User> | null>(null)
    const [pickingDonor, setPickingDonor] = useState<boolean>(false)
    const [selectedTab, setSelectedTab] = useState<MemberTabKey>('overview')
    const [activeFilterTag, setActiveFilterTag] = useState<string>('all')
    const [selectedMembershipTier, setSelectedMembershipTier] =
        useState<MembershipTier>()
    const [selectedLapsedEligibility, setSelectedLapsedEligibility] =
        useState<boolean>()
    const [selectedMembershipStatus, setSelectedMembershipStatus] = useState(
        DEFAULT_MEMBERSHIP_STATUS
    )
    const [selectedMembershipBenefit, setSelectedMembershipBenefit] =
        useState<string>()
    const [selectedState, setSelectedState] = useState<string>()
    const [selectedAgeRange, setSelectedAgeRange] = useState<string>()
    const [selectedPosition, setSelectedPosition] = useState<Position>()
    const [selectedRole, setSelectedRole] = useState<Role>()
    const [selectedLinkedDonors, setSelectedLinkedDonors] = useState<boolean>()
    const [selectedVerificationStatus, setSelectedVerificationStatus] =
        useState<VerificationStatus>()
    const [badgeMode, setBadgeMode] = useState<BadgeMode>('simple')
    const [showRowIcons, setShowRowIcons] = useState(false)
    const [showRowHeaders, setShowRowHeaders] = useState(false)

    const [sidebarMobileVisible, setSidebarMobileVisible] = useState(true)

    const loggedInUser = useCurrentUser()
    const positionQueries = usePositionQueries()

    const {
        query: searchQuery,
        search,
        onSearch,
    } = usePaginatedSearch('/users', zUserProfile, {
        search: {
            sort: SortDirection.DESC,
            sortField: 'created_at_utc',
            limit: 100,
        },
        transformSearchRequest: (search) =>
            search.searchField === 'phone' && search.query !== undefined
                ? { ...search, query: search.query.replace(/\D/g, '') }
                : search,
    })

    const { query: rolesQuery } = usePaginatedSearch('/roles', zRole, {
        search: { limit: 50 },
        all: true,
    })

    const {
        query: donorSearchQuery,
        search: donorSearch,
        onSearch: onDonorSearch,
    } = usePaginatedSearch('/actblue/donors', zActBlueDonor)

    const positionHierarchy = useQuery({
        queryKey: ['positionHierarchy'],
        queryFn: positionQueries.getPositionHierarchy,
        enabled: positionQueries.ready,
    })

    const positionNameOf = (userId: number) =>
        positionHierarchy.data?.positions.find((position) =>
            position.userIds.includes(userId)
        )?.name

    const renderUserBadge = (status: VerificationStatus) => {
        const verified = renderVerifiedBadge(status, badgeMode)
        if (!verified) return undefined
        return (
            <HoverTooltip
                variant="card"
                className={styles.badgeAnchor}
                content={renderVerificationLegend(status, badgeMode)}
            >
                {verified}
            </HoverTooltip>
        )
    }

    const roles = rolesQuery.data?.data ?? []

    const handleRoleFilterChange = (role?: Role) => {
        setSelectedRole(role)
        const rest = Object.fromEntries(
            Object.entries(search).filter(([key]) => key !== 'roleIds')
        )
        const roleFilter: Record<string, number[]> = {}
        if (role) roleFilter.roleIds = [role.id]
        onSearch({ ...rest, page: 0, ...roleFilter })
    }

    const handleStateFilterChange = (state?: string) => {
        setSelectedState(state)
        const rest = Object.fromEntries(
            Object.entries(search).filter(
                ([key]) => key !== 'states' && key !== 'hasState'
            )
        )
        const stateFilter =
            state === NO_STATE
                ? { hasState: false }
                : state && { states: [state] }
        onSearch({ ...rest, page: 0, ...stateFilter })
    }

    const handleAgeFilterChange = (ageRange?: string) => {
        setSelectedAgeRange(ageRange)
        const rest = Object.fromEntries(
            Object.entries(search).filter(
                ([key]) => !['minAge', 'maxAge', 'hasBirthdate'].includes(key)
            )
        )
        onSearch({
            ...rest,
            page: 0,
            ...AGE_FILTER_OPTIONS.find((option) => option.value === ageRange)
                ?.filter,
        })
    }

    const handleVerificationStatusFilterChange = (
        verificationStatus?: VerificationStatus
    ) => {
        setSelectedVerificationStatus(verificationStatus)
        const rest = Object.fromEntries(
            Object.entries(search).filter(
                ([key]) => key !== 'verificationStatus'
            )
        )
        onSearch({
            ...rest,
            page: 0,
            ...(verificationStatus && { verificationStatus }),
        })
    }

    const handleLinkedDonorsFilterChange = (hasLinkedDonors?: boolean) => {
        setSelectedLinkedDonors(hasLinkedDonors)
        const rest = Object.fromEntries(
            Object.entries(search).filter(([key]) => key !== 'hasLinkedDonors')
        )
        onSearch({
            ...rest,
            page: 0,
            ...(hasLinkedDonors !== undefined && { hasLinkedDonors }),
        })
    }

    const getFilterLabel = () => {
        const selectedStateLabel = STATE_FILTER_OPTIONS.find(
            (state) => state.value === selectedState
        )?.label
        return (
            [
                verificationStatusOptions.find(
                    (option) => option.value === selectedVerificationStatus
                )?.label,
                selectedStateLabel,
                AGE_FILTER_OPTIONS.find(
                    (option) => option.value === selectedAgeRange
                )?.label,
                selectedPosition?.name,
                selectedRole?.name,
                LINKED_FILTER_OPTIONS.find(
                    (option) => option.value === selectedLinkedDonors
                )?.label,
            ]
                .filter(Boolean)
                .join(` ${DOT_SEPARATOR} `) || 'All Users'
        )
    }

    const renderFilterIcon = () =>
        selectedVerificationStatus ? (
            <VerifiedBadgeIcon />
        ) : selectedState ? (
            <FaMapMarkerAlt />
        ) : selectedAgeRange ? (
            <FaBirthdayCake />
        ) : selectedPosition ? (
            <FaSitemap />
        ) : selectedRole ? (
            <FaUserShield />
        ) : (
            <FaUsers />
        )

    const memberFilterTags: FilterTagConfig[] = [
        {
            key: 'members',
            label: 'My Lists',
            icon: <FaUserTag />,
            color: '#5997E0',
            width: '11.65rem',
            menu: (
                <DropdownMenu narrowLayoutMode="trigger" align="start">
                    <DropdownMenuHeader title="My Lists" />
                    <DropdownMenuList>
                        <DropdownMenuEmpty>
                            No saved lists yet
                        </DropdownMenuEmpty>
                    </DropdownMenuList>
                </DropdownMenu>
            ),
        },
        {
            key: 'server',
            label: 'Server Members',
            icon: <FaClipboardUser />,
            color: '#62A46C',
            width: '11.65rem',
        },
        {
            key: 'donors',
            label: 'Donors',
            icon: <FaDollarSign />,
            color: '#7674B3',
            width: '11.65rem',
            menu: (
                <DropdownMenu narrowLayoutMode="trigger" align="start">
                    <DropdownMenuHeader title="Donors" />
                    <DropdownMenuList>
                        <DropdownMenuEmpty>
                            No donor filters yet
                        </DropdownMenuEmpty>
                    </DropdownMenuList>
                </DropdownMenu>
            ),
        },
        {
            key: 'dues',
            label:
                MEMBERSHIP_TIER_OPTIONS.find(
                    (option) => option.value === selectedMembershipTier
                )?.label ??
                LAPSED_ELIGIBILITY_OPTIONS.find(
                    (option) => option.value === selectedLapsedEligibility
                )?.label ??
                MEMBERSHIP_STATUS_OPTIONS.find(
                    (status) =>
                        status === selectedMembershipStatus &&
                        status !== DEFAULT_MEMBERSHIP_STATUS
                ) ??
                selectedMembershipBenefit ??
                'Membership',
            icon: <FaAddressCard />,
            color: '#C65882',
            width: '11.65rem',
            menu: (
                <DropdownMenu narrowLayoutMode="trigger" align="start">
                    <DropdownMenuHeader title="Membership" />
                    <DropdownMenuList>
                        <DropdownMenuOptions
                            label="Tier"
                            icon={<FaLayerGroup />}
                            options={MEMBERSHIP_TIER_OPTIONS}
                            value={selectedMembershipTier}
                            getKey={(tier) => tier.value}
                            getLabel={(tier) => tier.label}
                            onChange={(tier) => {
                                setSelectedLapsedEligibility(undefined)
                                setSelectedMembershipTier(tier?.value)
                                onSearch({ ...search, page: 0 })
                            }}
                        />
                        <DropdownMenuOptions
                            label="Eligibility"
                            icon={<FaUserClock />}
                            options={LAPSED_ELIGIBILITY_OPTIONS}
                            value={selectedLapsedEligibility?.toString()}
                            getKey={(option) => String(option.value)}
                            getLabel={(option) => option.label}
                            onChange={(option) => {
                                setSelectedMembershipTier(undefined)
                                setSelectedLapsedEligibility(option?.value)
                                onSearch({ ...search, page: 0 })
                            }}
                        />
                        <DropdownMenuOptions
                            label="Status"
                            icon={<FaCircleCheck />}
                            options={MEMBERSHIP_STATUS_OPTIONS}
                            value={selectedMembershipStatus}
                            defaultValue={DEFAULT_MEMBERSHIP_STATUS}
                            getKey={(option) => option}
                            getLabel={(option) => option}
                            onChange={(status) =>
                                setSelectedMembershipStatus(
                                    status ?? DEFAULT_MEMBERSHIP_STATUS
                                )
                            }
                        />
                        <DropdownMenuOptions
                            label="Benefits"
                            icon={<FaGift />}
                            options={MEMBERSHIP_BENEFIT_OPTIONS}
                            value={selectedMembershipBenefit}
                            getKey={(option) => option}
                            getLabel={(option) => option}
                            onChange={setSelectedMembershipBenefit}
                        />
                    </DropdownMenuList>
                </DropdownMenu>
            ),
        },
        {
            key: 'all',
            label: getFilterLabel(),
            icon: renderFilterIcon(),
            color: '#3A3A3C',
            width: '8.4rem',
            menu: (
                <DropdownMenu narrowLayoutMode="trigger">
                    <DropdownMenuHeader title="Filter by" />
                    <DropdownMenuList>
                        <DropdownMenuOptions
                            label="Status"
                            icon={<VerifiedBadgeIcon />}
                            options={STATUS_FILTER_OPTIONS}
                            value={selectedVerificationStatus}
                            getKey={(option) => option.value}
                            getLabel={(option) => option.label}
                            onChange={(option) =>
                                handleVerificationStatusFilterChange(
                                    option?.value
                                )
                            }
                        />
                        <DropdownMenuOptions
                            label="Age"
                            icon={<FaBirthdayCake />}
                            options={AGE_FILTER_OPTIONS}
                            value={selectedAgeRange}
                            getKey={(option) => option.value}
                            getLabel={(option) => option.label}
                            onChange={(option) => {
                                setSelectedPosition(undefined)
                                handleAgeFilterChange(option?.value)
                            }}
                        />
                        <DropdownMenuOptions
                            label="State"
                            icon={<FaMapMarkerAlt />}
                            options={STATE_FILTER_OPTIONS}
                            value={selectedState}
                            getKey={(state) => state.value}
                            getLabel={(state) => state.label}
                            onChange={(state) => {
                                setSelectedPosition(undefined)
                                handleStateFilterChange(state?.value)
                            }}
                        />
                        <DropdownMenuOptions
                            label="Position"
                            icon={<FaSitemap />}
                            options={positionHierarchy.data?.positions ?? []}
                            emptyMessage="No positions available"
                            value={selectedPosition?.id}
                            getKey={(position) => position.id}
                            getLabel={(position) => position.name}
                            onChange={(position) => {
                                if (selectedState) handleStateFilterChange()
                                setSelectedPosition(position)
                            }}
                        />
                        <DropdownMenuOptions
                            label="Role"
                            icon={<FaUserShield />}
                            options={roles}
                            emptyMessage="No roles available"
                            value={selectedRole?.id}
                            getKey={(role) => role.id}
                            getLabel={(role) => role.name}
                            onChange={handleRoleFilterChange}
                        />
                        <DropdownMenuOptions
                            label="Donor Linked"
                            icon={<FaLink />}
                            options={LINKED_FILTER_OPTIONS}
                            value={selectedLinkedDonors?.toString()}
                            getKey={(option) => String(option.value)}
                            getLabel={(option) => option.label}
                            onChange={(option) =>
                                handleLinkedDonorsFilterChange(option?.value)
                            }
                        />
                    </DropdownMenuList>
                </DropdownMenu>
            ),
        },
    ]

    const handleFilterTagChange = (key: string) => {
        setActiveFilterTag(key)
        // # TODO others blank on purpose waiting for API side logic to be implemented.
        const rest = Object.fromEntries(
            Object.entries(search).filter(
                ([k]) =>
                    ![
                        'isMember',
                        'hasLinkedDonors',
                        'isDuesPaying',
                        'isServerMember',
                    ].includes(k)
            )
        )
        const tagFilters: Record<string, (string | number | boolean)[]> = {}
        const hasLinkedDonors = key === 'donors' ? true : selectedLinkedDonors
        if (hasLinkedDonors !== undefined)
            tagFilters.hasLinkedDonors = [hasLinkedDonors]
        tagFilters.isDuesPaying = [key === 'dues']
        onSearch({ ...rest, page: 0, ...tagFilters })
    }

    const isMembershipTag = activeFilterTag === 'dues'
    const activeMembers = useActiveMatchedUsers(isMembershipTag, {
        page: search.page ?? 0,
        limit: search.limit ?? 25,
        tier: selectedMembershipTier,
        eligible: selectedLapsedEligibility,
        active: selectedMembershipStatus === DEFAULT_MEMBERSHIP_STATUS,
    })
    const listQuery = isMembershipTag
        ? {
              isPending: activeMembers.isPending,
              error: activeMembers.error,
              count: activeMembers.count,
              refetch: () => void activeMembers.refetch(),
          }
        : {
              isPending: isLoadingFreshData(searchQuery),
              error: searchQuery.error,
              count: searchQuery.data?.count,
              refetch: () => void searchQuery.refetch(),
          }

    const userQuery = useQuery({
        queryKey: [`/users/${selectedId}`],
        queryFn:
            ready && selectedId != null
                ? ({ signal }) =>
                      onGet('/users/:userId', zUser, {
                          params: { userId: selectedId },
                          query: {
                              includeDiscordUsers: true,
                              includeHistory: true,
                              includeDonors: true,
                          },
                          signal,
                      })
                : skipToken,
        placeholderData: keepPreviousData,
    })

    const updateMutation = useMutation<
        User,
        FetchError,
        {
            id: number
            user: User
            request: UpdateUserRequest
            positionUpdates?: { positionId: number; userIds: number[] }[]
        },
        User | undefined
    >({
        mutationFn: async ({ id, user, request, positionUpdates = [] }) => {
            // Positions store their members, so membership changes are saved
            // on each position before the user.
            await Promise.all(
                positionUpdates.map(({ positionId, userIds }) =>
                    positionQueries.updatePosition(positionId, { userIds })
                )
            )
            const result = await onPatch('/users/:userId', request, zUser, {
                params: { userId: id },
            })
            return { ...user, ...result }
        },
        onMutate: ({ id, user }) => {
            const prev: User | undefined = queryClient.getQueryData([
                `/users/${id}`,
            ])

            queryClient.setQueryData([`/users/${id}`], user)

            if (id == loggedInUser.data?.id)
                queryClient.setQueryData(['/users/current'], user)

            queryClient.setQueryData(
                ['/users', search],
                (res: PaginatedResponse<Role>) => ({
                    ...res,
                    data: res.data.map((prev) =>
                        prev.id == user.id ? user : prev
                    ),
                })
            )

            return prev
        },
        onError: (error, { id }, prev) => {
            console.error(error)

            queryClient.setQueryData([`/users/${id}`], prev)

            if (id == loggedInUser.data?.id)
                queryClient.setQueryData(['/users/current'], prev)

            queryClient.setQueryData(
                [`/users`, search],
                (res: PaginatedResponse<Role>) => ({
                    ...res,
                    data: res.data.map((user) =>
                        user.id == prev?.id ? prev : user
                    ),
                })
            )
        },
        onSuccess: (data, { id }) => {
            queryClient.setQueryData([`/users/${id}`], data)

            if (id == loggedInUser.data?.id)
                queryClient.setQueryData(['/users/current'], data)

            queryClient.setQueryData(
                [`/users`, search],
                (res: PaginatedResponse<Role>) => ({
                    ...res,
                    data: res.data.map((user) =>
                        user.id == data.id ? data : user
                    ),
                })
            )
        },
        onSettled: (_data, _error, { id }) =>
            Promise.all([
                queryClient.invalidateQueries({ queryKey: ['/users', search] }),
                queryClient.invalidateQueries({ queryKey: ['/users/current'] }),
                queryClient.invalidateQueries({
                    queryKey: [`/users/${id}`],
                }),
                queryClient.invalidateQueries({
                    queryKey: ['positionHierarchy'],
                }),
            ]),
    })

    const linkDonor = useLinkDonorToUser('Member Panel')
    const unlinkDonor = useUnlinkDonorFromUser('Member Panel')

    const handleSelectDonorItem = useCallback(
        async (donor: ActBlueDonor, userId: number) => {
            setPickingDonor(false)
            await linkDonor.mutateAsync({ donor, userId })
        },
        [linkDonor]
    )

    const handleDeleteDonorItem = useCallback(
        (donor: ActBlueDonor, userId: number) =>
            unlinkDonor.mutateAsync({ donorEmail: donor.email, userId }),
        [unlinkDonor]
    )

    const handleSelectItem = (value: UserProfile | User) => {
        if (value?.id === selectedId) return

        if (formState?.dirty) {
            const proceed = confirm(
                'You have unsaved changes! Selecting a new list element will discard them.'
            )
            if (!proceed) return
        }

        setSelectedId(value.id)

        setSelectedTab('overview')
    }

    const locationQuery = useQuery({
        queryKey: [`/locations/${formState?.form?.address?.zip}`],
        queryFn:
            ready &&
            formState?.mode === 'edit' &&
            formState.form.address?.zip?.length === 5
                ? async ({ signal }) => {
                      try {
                          return await onGet('/locations/:zip', zLocation, {
                              params: { zip: formState.form.address.zip! },
                              signal,
                          })
                      } catch {
                          return null
                      }
                  }
                : skipToken,
        placeholderData: keepPreviousData,
    })

    const handleSave = (user: User) => {
        const orNull = (value: string | null | undefined) =>
            value?.length ? value : null

        const buildAddress = () => ({
            addressLine1: orNull(user.address.addressLine1?.trim()),
            addressLine2: orNull(user.address.addressLine2?.trim()),
            city: orNull(user.address.city?.trim()),
            county: orNull(user.address.county?.trim()),
            state: orNull(user.address.state?.trim()),
            zip: orNull(user.address.zip?.trim()),
        })
        const address = buildAddress()

        const oldAddress = userQuery.data?.address ?? null
        const addressIsDirty =
            address.addressLine1 != oldAddress?.addressLine1 ||
            address.addressLine2 != oldAddress?.addressLine2 ||
            address.city != oldAddress?.city ||
            address.county != oldAddress?.county ||
            address.state != oldAddress?.state ||
            address.zip != oldAddress?.zip

        const request: UpdateUserRequest = z.parse(zUpdateUserRequest, {
            email: user.email,
            phone: user.phone,
            preferredName: user.preferredName,
            preferredPronouns: user.preferredPronouns,
            firstName: user.firstName,
            lastName: user.lastName,
            birthdate: user.birthdate,
            aliases: Array.from(user.aliases ?? []),
            membershipCardStatus: +user.membershipCardStatus,
            membershipMerchStatus: +user.membershipMerchStatus,
            shirtSize: user.shirtSize,
            duesPayingMember: user.duesPayingMember,
            membershipFulfillmentStatus: user.membershipFulfillmentStatus
                ? +user.membershipFulfillmentStatus
                : null,
            nameConfirmed: user.nameConfirmed,
            addressConfirmed: user.addressConfirmed,
            roles: user.roles?.map((role) => role.id),
            metaData: {
                dataSource: 'Member Panel',
                userWhoUpdatedId: loggedInUser.data?.id,
            },
        } satisfies UpdateUserRequest)
        if (addressIsDirty) request.address = address

        const before = new Set(
            (userQuery.data?.positions ?? []).map((position) => position.id)
        )
        const after = new Set(
            (user.positions ?? []).map((position) => position.id)
        )
        const positionUpdates = (positionHierarchy.data?.positions ?? [])
            .filter(
                (position) => before.has(position.id) !== after.has(position.id)
            )
            .map((position) => {
                const others = position.userIds.filter(
                    (userId) => userId !== user.id
                )
                return {
                    positionId: position.id,
                    userIds: after.has(position.id)
                        ? [...others, user.id]
                        : others,
                }
            })

        updateMutation.mutate({
            id: user.id,
            user,
            request,
            positionUpdates,
        })
    }

    const makeTitle = useCallback((user: User | UserProfile) => {
        if (user.firstName && user.lastName)
            return `${user.firstName} ${user.lastName}`
        if (user.firstName) return user.firstName
        if (user.preferredName) return user.preferredName
        return user.email ?? ''
    }, [])

    const renderDonorItem = useCallback(
        (item: ActBlueDonor, userId: number) => {
            return (
                <button
                    key={item.email}
                    type="button"
                    className={styles.donorPickerItem}
                    onClick={() => void handleSelectDonorItem(item, userId)}
                >
                    <span>{`${item.firstname} ${item.lastname}`}</span>
                </button>
            )
        },
        [handleSelectDonorItem]
    )

    const searching = !!search.query?.trim()

    const pinnedUsers = useMemo(() => {
        const currentUser = loggedInUser.data
        return currentUser && !searching ? [currentUser] : []
    }, [loggedInUser.data, searching])

    const listUsers: (User | UserProfile)[] = isMembershipTag
        ? activeMembers.users
        : (searchQuery.data?.data ?? [])
    const users = searching
        ? listUsers
        : listUsers.filter((user) => user.id !== loggedInUser.data?.id)

    useEffect(() => {
        if (navUserId == null) return

        const nextSelectedId = Number(navUserId)

        setSelectedId(Number.isFinite(nextSelectedId) ? nextSelectedId : null)
    }, [navUserId])

    const renderPage = () => {
        if (!selectedId) return null

        const user = userQuery.data ?? LOADING_USER

        switch (selectedTab) {
            case 'overview':
                return (
                    <MemberView
                        selectedId={selectedId}
                        user={user}
                        selectedHistory={null}
                        setFormState={setFormState}
                        saving={updateMutation.isPending}
                        editing={formState?.mode === 'edit'}
                        location={
                            locationQuery.isPlaceholderData
                                ? null
                                : locationQuery.data
                        }
                        invalidZip={
                            !locationQuery.isPending &&
                            !locationQuery.isPlaceholderData &&
                            locationQuery.data == null
                                ? formState?.form?.address?.zip
                                : null
                        }
                        isInvalid={
                            formState?.form?.address?.zip != null &&
                            (locationQuery.data == null ||
                                locationQuery.isPending ||
                                locationQuery.isPlaceholderData)
                        }
                        roles={roles}
                        positions={positionHierarchy.data?.positions ?? []}
                        makeFormTitle={() => makeTitle(user)}
                        handleSave={handleSave}
                        showRowIcons={showRowIcons}
                    />
                )

            case 'donorMatching':
                return (
                    <DonorView
                        key={user.id}
                        selectedId={selectedId}
                        user={user}
                        pickingDonor={pickingDonor}
                        setPickingDonor={setPickingDonor}
                        isRefetching={userQuery.isRefetching}
                        linking={linkDonor.isPending}
                        donorSearch={donorSearch}
                        donorSearchQuery={donorSearchQuery}
                        onDonorSearch={onDonorSearch}
                        renderDonorItem={renderDonorItem}
                        handleDeleteDonorItem={(value, userId) =>
                            void handleDeleteDonorItem(value, userId)
                        }
                    />
                )

            case 'history':
                return (
                    <HistoryView
                        key={selectedId}
                        user={user}
                        isRefetching={userQuery.isRefetching}
                    />
                )

            default:
                return null
        }
    }

    const renderDetails = () => {
        const loadingUser =
            selectedId != null &&
            (userQuery.isPending || userQuery.isPlaceholderData)
        const user = userQuery.data ?? LOADING_USER
        const tabBar = (
            <TabBar
                tabs={tabs}
                value={selectedTab}
                onChange={(key) => setSelectedTab(key as MemberTabKey)}
            />
        )

        return (
            <div className={styles.detailsPane}>
                <MobileSidebarBackButton
                    label="Members"
                    sidebarMobileVisible={sidebarMobileVisible}
                    onBack={() => setSidebarMobileVisible(true)}
                    className={styles.backButton}
                />

                {selectedId != null && userQuery.error && (
                    <StateView
                        icon={FaUsers}
                        error={parseErrorMessage(userQuery.error)}
                        errorTitle="Could not load member"
                        onRetry={() => void userQuery.refetch()}
                    />
                )}

                {selectedId != null && !userQuery.error && (
                    <>
                        <PanelBanner
                            cover
                            loading={loadingUser}
                            avatar={{
                                framed: true,
                                image: (
                                    <DiscordAvatar
                                        discordUserId={
                                            user.discordUsers?.[0]?.id
                                        }
                                        imageId={user.discordUsers?.[0]?.image}
                                        size={64}
                                        loading={loadingUser}
                                    />
                                ),
                            }}
                            title={makeTitle(user)}
                            titleAddon={renderUserBadge(
                                user.verificationStatus
                            )}
                            subtitle={
                                user.discordUsers?.[0]?.username
                                    ? `@${user.discordUsers[0].username}`
                                    : 'NOT FOUND'
                            }
                            statusPill={{
                                label:
                                    positionNameOf(user.id) ??
                                    'Community Member',
                            }}
                            // menuButton={{
                            //     menu: (
                            //         <div className={styles.filterMenu}>
                            //             <p className={styles.emptyFilterMenu}>
                            //                 No actions yet
                            //             </p>
                            //         </div>
                            //     ),
                            // }}
                            tabBar={tabBar}
                        />
                        <div className={styles.detailsContent}>
                            <ListContext.Provider
                                value={{ editing: false, loading: loadingUser }}
                            >
                                {renderPage()}
                            </ListContext.Provider>
                        </div>
                    </>
                )}
            </div>
        )
    }

    const sidebarFilters: SidebarListFiltersProps = {
        search,
        onSearch,
        searchFieldOptions: MEMBER_FIELD_OPTIONS,
        sortFieldOptions: MEMBER_SORT_FIELD_OPTIONS,
        defaultSortField: 'created_at_utc',
        showSort: true,
        showLimit: true,
    }

    const sidebarFooterProperties = () => ({
        page: search.page ?? 0,
        pageSize: search.limit ?? 25,
        count: listQuery.count,
        isPending: listQuery.isPending,
        onPageChange: (nextPage: number) =>
            onSearch({ ...search, page: nextPage }),
    })

    return (
        <ProtectedPanel
            label="Members"
            requiredPermissions={[PermissionIds.VIEW_MEMBER_PANEL]}
        >
            <Panel
                includeSidebar
                collapsedSidebarMode="compact"
                sidebarTogglePlacement="header"
                showSidebarFooterWhenCollapsed={false}
                showSidebarBorderWhenCollapsed
                largeTitle
                sidebarWidth="25.5rem"
                collapsedSidebarWidth="5rem"
                sidebarClassName={styles.sidebarBg}
                sidebarMobileVisible={sidebarMobileVisible}
                label="Members"
                showScrollbar={false}
                emptyDetail={{
                    selected: selectedId != null,
                    icon: FaUsers,
                    title: 'No user selected',
                    hint: 'Pick a member from the list to see their details.',
                }}
                sidebarList={{
                    search: { search, onSearch },
                    footer: sidebarFooterProperties(),
                    filters: sidebarFilters,
                    filterTags: {
                        tags: memberFilterTags,
                        activeTag: activeFilterTag,
                        onChange: handleFilterTagChange,
                    },
                }}
                prominentHeaderButton={{
                    icon: <IoEllipsisVertical size={20} />,
                    label: 'More options',
                    menu: (
                        <DropdownMenuList>
                            <DropdownMenuOptions
                                label="Verification Badges"
                                icon={<VerifiedBadgeIcon />}
                                options={BADGE_MODE_OPTIONS}
                                value={badgeMode}
                                defaultValue="simple"
                                getKey={(option) => option.value}
                                getLabel={(option) => option.label}
                                onChange={(option) =>
                                    setBadgeMode(option?.value ?? 'simple')
                                }
                            />
                            <DropdownMenuSwitch
                                label="Row Icons"
                                icon={<FaRegListAlt />}
                                checked={showRowIcons}
                                onCheckedChange={setShowRowIcons}
                            />
                            <DropdownMenuSwitch
                                label="Row Headers"
                                icon={<FaSortAlphaDown />}
                                checked={showRowHeaders}
                                onCheckedChange={setShowRowHeaders}
                            />
                        </DropdownMenuList>
                    ),
                }}
                sidebarBody={
                    <SidebarBody<User | UserProfile>
                        items={users}
                        pinnedItems={pinnedUsers}
                        isLoading={listQuery.isPending}
                        skeleton={{
                            icon: (
                                <DiscordAvatar
                                    discordUserId={undefined}
                                    imageId={undefined}
                                    size={40}
                                    loading
                                />
                            ),
                            subtitle: true,
                        }}
                        error={listQuery.error}
                        onRetry={listQuery.refetch}
                        selectedKey={selectedId}
                        getSectionLabel={
                            showRowHeaders
                                ? ROW_HEADER_LABELS[search.sortField ?? '']
                                : undefined
                        }
                        renderItem={(user) => ({
                            key: user.id,
                            label: makeTitle(user),
                            labelAddon: renderUserBadge(
                                user.verificationStatus
                            ),
                            subtitle: user.discordUsers?.[0]?.username
                                ? `@${user.discordUsers[0].username}`
                                : 'NOT FOUND',
                            labelPill: user.preferredPronouns?.trim() ?? '',
                            tagLabel:
                                user.id === loggedInUser.data?.id
                                    ? 'You'
                                    : undefined,
                            icon: (
                                <DiscordAvatar
                                    discordUserId={user.discordUsers?.[0]?.id}
                                    imageId={user.discordUsers?.[0]?.image}
                                    size={40}
                                />
                            ),
                            href: `/volunteer_dashboard/panels/members?userId=${user.id}`,
                            onClick: (event) => {
                                event.preventDefault()
                                handleSelectItem(user)
                                setSidebarMobileVisible(false)
                            },
                        })}
                    />
                }
            >
                {renderDetails()}
            </Panel>
        </ProtectedPanel>
    )
}
