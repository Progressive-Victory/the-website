'use client'

import { donorDetailLists } from './donorDetails'
import styles from './page.module.css'
import { MobileSidebarBackButton } from '@/app/volunteer_dashboard/layout/MobileSidebarBackButton'
import { useChartFormOptions } from '@/app/volunteer_dashboard/panels/fundraising/fundraising.helpers'
import {
    LAPSED_ELIGIBILITY_OPTIONS,
    MEMBERSHIP_BENEFIT_OPTIONS,
    MEMBERSHIP_STATUS_OPTIONS,
    LINKED_FILTER_OPTIONS,
    MEMBERSHIP_TIER_OPTIONS,
} from '@/app/volunteer_dashboard/panels/membership/membership.helpers'
import type { MembershipTier } from '@/app/volunteer_dashboard/panels/membership/membership.types'
import {
    DropdownMenu,
    DropdownMenuHeader,
    DropdownMenuEmpty,
    DropdownMenuItem,
    DropdownMenuList,
    DropdownMenuRadioGroup,
    DropdownMenuOptions,
    ListContext,
} from '@/components/common'
import { FormState, Form } from '@/components/common/forms'
import tagStyles from '@/components/common/navigation_stack/navigation_button/TagSection.module.css'
import Panel from '@/components/common/panel/Panel'
import { ProtectedPanel } from '@/components/common/panel/ProtectedPanel'
import { SidebarBody } from '@/components/common/panel/sidebar_list/SidebarBody'
import {
    SidebarListFilters,
    type SidebarListFieldOption,
    type SidebarListFiltersProps,
} from '@/components/common/panel/sidebar_list/SidebarList'
import { type FilterTagConfig } from '@/components/common/panel/sidebar_list/filter_tags'
import { PermissionIds, stateOptions } from '@/models'
import {
    cn,
    DOT_SEPARATOR,
    formatCurrency,
    formatTimeAgo,
    isLoadingFreshData,
    parseErrorMessage,
} from '@/util'
import { useFetch, usePaginatedSearch } from '@/util/hooks'
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import { ActBlueDonor, zActBlueDonor } from 'pv-contracts/data'
import { SortDirection } from 'pv-contracts/requests'
import { useEffect, useState, type ReactElement } from 'react'
import {
    FaGift,
    FaLayerGroup,
    FaMapMarkerAlt,
    FaUserCheck,
    FaUserClock,
    FaUsers,
    FaUserTag,
} from 'react-icons/fa'
import {
    FaAddressCard,
    FaCircleCheck,
    FaDollarSign,
    FaFileInvoiceDollar,
    FaRepeat,
} from 'react-icons/fa6'
import { IoEllipsisVertical } from 'react-icons/io5'

const DONOR_FIELD_OPTIONS: SidebarListFieldOption[] = [
    { value: 'first_name', label: 'First Name' },
    { value: 'last_name', label: 'Last Name' },
    { value: 'email', label: 'Email' },
    { value: 'state', label: 'State' },
]

const DONOR_SORT_FIELD_OPTIONS: SidebarListFieldOption[] = [
    { value: 'first_name', label: 'Full Name', kind: 'alphabetical' },
    { value: 'last_name', label: 'Last Name', kind: 'alphabetical' },
    { value: 'email', label: 'Email', kind: 'alphabetical' },
    { value: 'total_donated', label: 'Total Donated', kind: 'numeric' },
    {
        value: 'last_donation_at',
        label: 'Last Donation',
        kind: 'chronological',
    },
]

const LOADING_DONOR = {} as ActBlueDonor

function emptyFilterMenu(
    label: string,
    message: string,
    align: 'start' | 'auto' = 'start'
) {
    return (
        <DropdownMenu narrowLayoutMode="trigger" align={align}>
            <DropdownMenuHeader title={label} />
            <DropdownMenuList>
                <DropdownMenuEmpty>{message}</DropdownMenuEmpty>
            </DropdownMenuList>
        </DropdownMenu>
    )
}

const MY_LISTS_TAG: FilterTagConfig = {
    key: 'members',
    label: 'My Lists',
    icon: <FaUserTag />,
    color: '#5997E0',
    width: '11.65rem',
    menu: emptyFilterMenu('My Lists', 'No saved lists yet'),
}

const DONORS_TAG: FilterTagConfig = {
    key: 'donors',
    label: 'Donors',
    icon: <FaDollarSign />,
    color: '#7674B3',
    width: '11.65rem',
    menu: emptyFilterMenu('Donors', 'No donor filters yet'),
}

function contributionFormTag(
    forms: string[],
    selected: string | undefined,
    onSelect: (form?: string) => void
): FilterTagConfig {
    return {
        key: 'form',
        label: selected ?? 'Contribution Form',
        icon: <FaFileInvoiceDollar />,
        color: '#62A46C',
        width: '11.65rem',
        menu: (
            <DropdownMenu
                style={{ maxWidth: '14rem' }}
                narrowLayoutMode="trigger"
                align="start"
            >
                <DropdownMenuHeader title="Contribution Form" />
                <DropdownMenuList className={styles.formMenu}>
                    <DropdownMenuItem
                        checked={selected === undefined}
                        onSelect={() => onSelect(undefined)}
                    >
                        All
                    </DropdownMenuItem>
                    <DropdownMenuRadioGroup
                        value={selected}
                        onValueChange={onSelect}
                    >
                        {forms.map((form) => (
                            <DropdownMenuItem
                                key={form}
                                type="radio"
                                value={form}
                            >
                                {form}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuList>
            </DropdownMenu>
        ),
    }
}

type DonorFilterKey = 'matched' | 'form' | 'amount' | 'recurrence' | 'state'

interface MembershipFilters {
    tier?: MembershipTier
    eligible?: boolean
    status?: string
    benefit?: string
}

const membershipTagLabel = ({
    tier,
    eligible,
    status,
    benefit,
}: MembershipFilters) =>
    MEMBERSHIP_TIER_OPTIONS.find((option) => option.value === tier)?.label ??
    LAPSED_ELIGIBILITY_OPTIONS.find((option) => option.value === eligible)
        ?.label ??
    status ??
    benefit ??
    'Membership'

const DONOR_FILTER_SUBMENUS: {
    key: DonorFilterKey
    label: string
    icon: ReactElement
    options: string[]
}[] = [
    {
        key: 'matched',
        label: 'User Linked',
        icon: <FaUserCheck />,
        options: LINKED_FILTER_OPTIONS.map((option) => option.label),
    },
    {
        key: 'form',
        label: 'Contribution Form',
        icon: <FaFileInvoiceDollar />,
        options: [],
    },
    {
        key: 'amount',
        label: 'Amount',
        icon: <FaDollarSign />,
        options: ['Under $25', '$25 – $99', '$100 – $499', '$500+'],
    },
    {
        key: 'recurrence',
        label: 'Recurrence',
        icon: <FaRepeat />,
        options: ['One-Time', 'Monthly', 'Weekly', 'Cancelled'],
    },
    {
        key: 'state',
        label: 'State',
        icon: <FaMapMarkerAlt />,
        options: stateOptions.map((state) => state.label),
    },
]

export default function Page() {
    const { ready, onGet } = useFetch()
    const navParams = useSearchParams()
    const navEmail = navParams.get('email')

    const [selectedEmail, setSelectedEmail] = useState<string | null>(navEmail)
    const [formState, setFormState] = useState<FormState<ActBlueDonor> | null>(
        null
    )
    const [sidebarMobileVisible, setSidebarMobileVisible] = useState(true)
    const [activeFilterTag, setActiveFilterTag] = useState('all')
    const [donorFilters, setDonorFilters] = useState<
        Partial<Record<DonorFilterKey, string>>
    >({})
    const [membershipFilters, setMembershipFilters] =
        useState<MembershipFilters>({})
    const setMembershipFilter = (next: MembershipFilters) =>
        setMembershipFilters((current) => ({ ...current, ...next }))
    const formOptions = useChartFormOptions(
        null,
        null,
        donorFilters.form ? [donorFilters.form] : []
    )

    const {
        query: searchQuery,
        search,
        onSearch,
    } = usePaginatedSearch('/actblue/donors', zActBlueDonor, {
        search: { sort: SortDirection.DESC, sortField: 'total_donated' },
    })

    const handleLinkedUserFilterChange = (label?: string) => {
        const hasLinkedUser = LINKED_FILTER_OPTIONS.find(
            (option) => option.label === label
        )?.value
        const rest = Object.fromEntries(
            Object.entries(search).filter(([key]) => key !== 'hasLinkedUser')
        )
        onSearch({
            ...rest,
            page: 0,
            ...(hasLinkedUser !== undefined && { hasLinkedUser }),
        })
    }

    const filterTags: FilterTagConfig[] = [
        MY_LISTS_TAG,
        contributionFormTag(formOptions, donorFilters.form, (form) =>
            setDonorFilters((current) => ({ ...current, form }))
        ),
        DONORS_TAG,
        {
            key: 'dues',
            label: membershipTagLabel(membershipFilters),
            icon: <FaAddressCard />,
            color: '#C65882',
            width: '11.65rem',
            menu: (
                <DropdownMenu narrowLayoutMode="trigger" align="start">
                    <DropdownMenuHeader title="Membership" />
                    <DropdownMenuList>
                        <DropdownMenuItem
                            checked={Object.values(membershipFilters).every(
                                (value) => value === undefined
                            )}
                            onSelect={() => setMembershipFilters({})}
                        >
                            All
                        </DropdownMenuItem>
                        <DropdownMenuOptions
                            label="Tier"
                            icon={<FaLayerGroup />}
                            options={MEMBERSHIP_TIER_OPTIONS}
                            value={membershipFilters.tier}
                            getKey={(tier) => tier.value}
                            getLabel={(tier) => tier.label}
                            onChange={(tier) =>
                                setMembershipFilter({
                                    tier: tier?.value,
                                    eligible: undefined,
                                })
                            }
                        />
                        <DropdownMenuOptions
                            label="Eligibility"
                            icon={<FaUserClock />}
                            options={LAPSED_ELIGIBILITY_OPTIONS}
                            value={membershipFilters.eligible?.toString()}
                            getKey={(option) => String(option.value)}
                            getLabel={(option) => option.label}
                            onChange={(option) =>
                                setMembershipFilter({
                                    tier: undefined,
                                    eligible: option?.value,
                                })
                            }
                        />
                        <DropdownMenuOptions
                            label="Status"
                            icon={<FaCircleCheck />}
                            options={MEMBERSHIP_STATUS_OPTIONS}
                            value={membershipFilters.status}
                            getKey={(option) => option}
                            getLabel={(option) => option}
                            onChange={(status) =>
                                setMembershipFilter({ status })
                            }
                        />
                        <DropdownMenuOptions
                            label="Benefits"
                            icon={<FaGift />}
                            options={MEMBERSHIP_BENEFIT_OPTIONS}
                            value={membershipFilters.benefit}
                            getKey={(option) => option}
                            getLabel={(option) => option}
                            onChange={(benefit) =>
                                setMembershipFilter({ benefit })
                            }
                        />
                    </DropdownMenuList>
                </DropdownMenu>
            ),
        },
        {
            key: 'all',
            label: 'All Donors',
            icon: <FaUsers />,
            color: '#3A3A3C',
            width: '8.4rem',
            truncate: false,
            menu: (
                <DropdownMenu narrowLayoutMode="trigger">
                    <DropdownMenuHeader title="Filter by" />
                    <DropdownMenuList>
                        {DONOR_FILTER_SUBMENUS.map((submenu) => (
                            <DropdownMenuOptions
                                key={submenu.key}
                                label={submenu.label}
                                icon={submenu.icon}
                                options={
                                    submenu.key === 'form'
                                        ? formOptions
                                        : submenu.options
                                }
                                emptyMessage="No forms available"
                                value={donorFilters[submenu.key]}
                                getKey={(option) => option}
                                getLabel={(option) => option}
                                onChange={(option) => {
                                    setDonorFilters((current) => ({
                                        ...current,
                                        [submenu.key]: option,
                                    }))
                                    if (submenu.key === 'matched')
                                        handleLinkedUserFilterChange(option)
                                }}
                            />
                        ))}
                    </DropdownMenuList>
                </DropdownMenu>
            ),
        },
    ]

    const donorQuery = useQuery({
        queryKey: [`/actblue/donors/${selectedEmail}`],
        queryFn:
            ready && selectedEmail != null
                ? ({ signal }) =>
                      onGet('/actblue/donors/:donorEmail', zActBlueDonor, {
                          params: { donorEmail: selectedEmail },
                          signal,
                      })
                : skipToken,
        placeholderData: keepPreviousData,
    })

    useEffect(() => {
        setSelectedEmail(navEmail)
    }, [navEmail])

    const handleSelectItem = (value: ActBlueDonor) => {
        if (value?.email === selectedEmail) return

        if (formState?.dirty) {
            const proceed = confirm(
                'You have unsaved changes! Selecting a new list element will discard them.'
            )
            if (!proceed) return
        }

        setSelectedEmail(value.email)
    }

    const makeTitle = (donor: ActBlueDonor) => {
        return `${donor.firstname} ${donor.lastname}`
    }

    const donors = searchQuery.data?.data ?? []
    const resultCount = searchQuery.data?.count
    const loadingDonor = donorQuery.isPending || donorQuery.isPlaceholderData
    const donor = donorQuery.data ?? LOADING_DONOR
    const sidebarFilters: SidebarListFiltersProps = {
        search,
        onSearch,
        searchFieldOptions: DONOR_FIELD_OPTIONS,
        sortFieldOptions: DONOR_SORT_FIELD_OPTIONS,
        defaultSortField: 'total_donated',
        showSort: true,
        showLimit: true,
    }

    return (
        <ProtectedPanel
            label="Donors"
            requiredPermissions={[PermissionIds.VIEW_DONORS_PANEL]}
        >
            <Panel
                includeSidebar
                largeTitle
                sidebarWidth="25.5rem"
                sidebarClassName={styles.sidebarBg}
                sidebarMobileVisible={sidebarMobileVisible}
                label="Donors"
                showScrollbar={false}
                emptyDetail={{
                    selected: selectedEmail != null,
                    icon: FaDollarSign,
                    title: 'No donor selected',
                    hint: 'Pick a donor from the list to see their details.',
                }}
                sidebarList={{
                    search: { search, onSearch },
                    footer: {
                        page: search.page ?? 0,
                        pageSize: search.limit ?? 25,
                        count: resultCount,
                        isPending: isLoadingFreshData(searchQuery),
                        onPageChange: (nextPage: number) =>
                            onSearch({ ...search, page: nextPage }),
                    },
                    filters: sidebarFilters,
                    filterTags: {
                        tags: filterTags,
                        activeTag: activeFilterTag,
                        onChange: setActiveFilterTag,
                    },
                }}
                prominentHeaderButton={{
                    icon: <IoEllipsisVertical size={20} />,
                    menu: () => <SidebarListFilters {...sidebarFilters} />,
                }}
                sidebarBody={
                    <SidebarBody<ActBlueDonor>
                        items={donors}
                        isLoading={isLoadingFreshData(searchQuery)}
                        error={searchQuery.error}
                        onRetry={() => void searchQuery.refetch()}
                        selectedKey={selectedEmail}
                        renderItem={(donor) => ({
                            key: donor.email,
                            label: makeTitle(donor),
                            subtitle: donor.lastDonationAt
                                ? `${formatCurrency(donor.lastDonationAmount)} ${DOT_SEPARATOR} ${formatTimeAgo(donor.lastDonationAt)}`
                                : 'No donations',
                            tagLabel: formatCurrency(donor.totalDonated ?? 0),
                            tagClassName: tagStyles.tagLabelGray,
                            href: `/volunteer_dashboard/panels/donors?email=${donor.email}`,
                            onClick: (event) => {
                                event.preventDefault()
                                handleSelectItem(donor)
                                setSidebarMobileVisible(false)
                            },
                        })}
                    />
                }
            >
                <div className={styles.detailPane}>
                    <MobileSidebarBackButton
                        label="Donors"
                        sidebarMobileVisible={sidebarMobileVisible}
                        onBack={() => setSidebarMobileVisible(true)}
                    />
                    {selectedEmail && donorQuery.error && (
                        <div
                            className={cn(styles.emptyState, styles.errorState)}
                        >
                            Error: {parseErrorMessage(donorQuery.error)}
                        </div>
                    )}
                    {selectedEmail && !donorQuery.error && (
                        <ListContext.Provider
                            value={{ editing: false, loading: loadingDonor }}
                        >
                            <Form<ActBlueDonor>
                                key={selectedEmail}
                                form={donor}
                                title={makeTitle(donor)}
                                readonly={true}
                                saving={false}
                                isInvalid={false}
                                onUpdate={setFormState}
                                onSave={() => {
                                    return
                                }}
                            >
                                {donorDetailLists(donor)}
                            </Form>
                        </ListContext.Provider>
                    )}
                </div>
            </Panel>
        </ProtectedPanel>
    )
}
