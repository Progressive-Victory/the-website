'use client'

import { donorDetailLists } from './donorDetails'
import styles from './page.module.css'
import { FilterSubmenu } from '@/app/volunteer_dashboard/layout/FilterSubmenu'
import {
    FilterTags,
    type FilterTag,
} from '@/app/volunteer_dashboard/layout/FilterTags'
import { MobileSidebarBackButton } from '@/app/volunteer_dashboard/layout/MobileSidebarBackButton'
import { useChartFormOptions } from '@/app/volunteer_dashboard/panels/fundraising/useFundraisingChartData'
import {
    LAPSED_ELIGIBILITY_OPTIONS,
    MEMBERSHIP_TIER_OPTIONS,
} from '@/app/volunteer_dashboard/panels/membership/membership.helpers'
import type { MembershipTier } from '@/app/volunteer_dashboard/panels/membership/membership.types'
import {
    DropdownOverlay,
    DropdownOverlayButton,
    ListContext,
} from '@/components/common'
import { FormState, Form } from '@/components/common/forms'
import Panel from '@/components/common/panel/Panel'
import { ProtectedPanel } from '@/components/common/panel/ProtectedPanel'
import { SidebarBody } from '@/components/common/panel/sidebar_list/SidebarBody'
import {
    SidebarListFilters,
    type SidebarListFiltersProps,
} from '@/components/common/panel/sidebar_list/SidebarList'
import { PermissionIds, stateOptions } from '@/models'
import { cn, parseErrorMessage } from '@/util'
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

const DONOR_FIELD_OPTIONS = [
    { value: 'firstname', label: 'First Name' },
    { value: 'lastname', label: 'Last Name' },
    { value: 'email', label: 'Email' },
    { value: 'state', label: 'State' },
]

const DONOR_SORT_FIELD_OPTIONS = DONOR_FIELD_OPTIONS.filter(
    (option) => option.value !== 'state'
)

const LOADING_DONOR = {} as ActBlueDonor

function emptyFilterMenu(
    label: string,
    message: string,
    align: 'start' | 'auto' = 'start'
): FilterTag['dropdownOverlay'] {
    return function EmptyFilterMenu({
        closeDropdown,
    }: {
        closeDropdown: () => void
    }) {
        return (
            <DropdownOverlay
                label={label}
                onClose={closeDropdown}
                narrowLayoutMode="trigger"
                align={align}
                body={
                    <div className={styles.filterMenu}>
                        <p className={styles.emptyFilterMenu}>{message}</p>
                    </div>
                }
            />
        )
    }
}

const MY_LISTS_TAG: FilterTag = {
    key: 'members',
    label: 'My Lists',
    icon: <FaUserTag />,
    color: '#5997E0',
    width: '11.65rem',
    activeRedirect: 'all',
    scrollLeft: 'members',
    scrollRight: 'all',
    dropdownOverlay: emptyFilterMenu('My Lists', 'No saved lists yet'),
}

const DONORS_TAG: FilterTag = {
    key: 'donors',
    label: 'Donors',
    icon: <FaDollarSign />,
    color: '#7674B3',
    width: '11.65rem',
    activeRedirect: 'all',
    scrollLeft: 'members',
    scrollRight: 'all',
    dropdownOverlay: emptyFilterMenu('Donors', 'No donor filters yet'),
}

function contributionFormTag(
    forms: string[],
    selected: string | undefined,
    onSelect: (form?: string) => void
): FilterTag {
    return {
        key: 'form',
        label: selected ?? 'Contribution Form',
        icon: <FaFileInvoiceDollar />,
        color: '#62A46C',
        width: '11.65rem',
        activeRedirect: 'all',
        scrollLeft: 'members',
        scrollRight: 'all',
        dropdownOverlay: ({ closeDropdown }) => (
            <DropdownOverlay
                label="Contribution Form"
                style={{ maxWidth: '14rem' }}
                onClose={closeDropdown}
                narrowLayoutMode="trigger"
                align="start"
                body={
                    <div className={cn(styles.filterMenu, styles.formMenu)}>
                        <DropdownOverlayButton
                            checked={selected === undefined}
                            onClick={() => {
                                onSelect(undefined)
                                closeDropdown()
                            }}
                        >
                            All
                        </DropdownOverlayButton>
                        {forms.map((form) => (
                            <DropdownOverlayButton
                                key={form}
                                checked={selected === form}
                                onCheckedChange={(checked) => {
                                    onSelect(checked ? form : undefined)
                                    closeDropdown()
                                }}
                            >
                                {form}
                            </DropdownOverlayButton>
                        ))}
                    </div>
                }
            />
        ),
    }
}

type DonorFilterKey = 'matched' | 'form' | 'amount' | 'recurrence' | 'state'

const MEMBERSHIP_STATUS_OPTIONS = ['Active', 'Canceled']

const MEMBERSHIP_BENEFIT_OPTIONS = [
    'Card Printed',
    'Label Printed',
    'Card Packed',
    'Shipped',
]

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
        label: 'Donor Matched',
        icon: <FaUserCheck />,
        options: ['Matched', 'Not Matched'],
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

    const filterTags: FilterTag[] = [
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
            activeRedirect: 'all',
            scrollLeft: 'members',
            scrollRight: 'all',
            dropdownOverlay: ({ closeDropdown }) => (
                <DropdownOverlay
                    label="Membership"
                    onClose={closeDropdown}
                    narrowLayoutMode="trigger"
                    align="start"
                    body={
                        <div className={styles.filterMenu}>
                            <DropdownOverlayButton
                                checked={Object.values(membershipFilters).every(
                                    (value) => value === undefined
                                )}
                                onClick={() => {
                                    setMembershipFilters({})
                                    closeDropdown()
                                }}
                            >
                                All
                            </DropdownOverlayButton>
                            <FilterSubmenu
                                label="Tier"
                                icon={<FaLayerGroup />}
                                active={membershipFilters.tier !== undefined}
                                options={MEMBERSHIP_TIER_OPTIONS}
                                optionKey={(tier) => tier.value}
                                optionLabel={(tier) => tier.label}
                                isSelected={(tier) =>
                                    membershipFilters.tier === tier.value
                                }
                                onSelect={(tier) =>
                                    setMembershipFilter({
                                        tier: tier?.value,
                                        eligible: undefined,
                                    })
                                }
                                closeDropdown={closeDropdown}
                            />
                            <FilterSubmenu
                                label="Eligibility"
                                icon={<FaUserClock />}
                                active={
                                    membershipFilters.eligible !== undefined
                                }
                                options={LAPSED_ELIGIBILITY_OPTIONS}
                                optionKey={(option) => String(option.value)}
                                optionLabel={(option) => option.label}
                                isSelected={(option) =>
                                    membershipFilters.eligible === option.value
                                }
                                onSelect={(option) =>
                                    setMembershipFilter({
                                        tier: undefined,
                                        eligible: option?.value,
                                    })
                                }
                                closeDropdown={closeDropdown}
                            />
                            <FilterSubmenu
                                label="Status"
                                icon={<FaCircleCheck />}
                                active={membershipFilters.status !== undefined}
                                options={MEMBERSHIP_STATUS_OPTIONS}
                                optionKey={(option) => option}
                                optionLabel={(option) => option}
                                isSelected={(option) =>
                                    membershipFilters.status === option
                                }
                                onSelect={(status) =>
                                    setMembershipFilter({ status })
                                }
                                closeDropdown={closeDropdown}
                            />
                            <FilterSubmenu
                                label="Benefits"
                                icon={<FaGift />}
                                active={membershipFilters.benefit !== undefined}
                                options={MEMBERSHIP_BENEFIT_OPTIONS}
                                optionKey={(option) => option}
                                optionLabel={(option) => option}
                                isSelected={(option) =>
                                    membershipFilters.benefit === option
                                }
                                onSelect={(benefit) =>
                                    setMembershipFilter({ benefit })
                                }
                                closeDropdown={closeDropdown}
                            />
                        </div>
                    }
                />
            ),
        },
        {
            key: 'all',
            label: 'All Donors',
            icon: <FaUsers />,
            color: '#3A3A3C',
            width: '8.4rem',
            truncate: false,
            activeRedirect: 'members',
            scrollLeft: 'members',
            scrollRight: 'all',
            dropdownOverlay: ({ closeDropdown }) => (
                <DropdownOverlay
                    label="Filter by"
                    onClose={closeDropdown}
                    narrowLayoutMode="trigger"
                    body={
                        <div className={styles.filterMenu}>
                            {DONOR_FILTER_SUBMENUS.map((submenu) => (
                                <FilterSubmenu
                                    key={submenu.key}
                                    label={submenu.label}
                                    icon={submenu.icon}
                                    active={donorFilters[submenu.key] != null}
                                    options={
                                        submenu.key === 'form'
                                            ? formOptions
                                            : submenu.options
                                    }
                                    emptyMessage="No forms available"
                                    optionKey={(option) => option}
                                    optionLabel={(option) => option}
                                    isSelected={(option) =>
                                        donorFilters[submenu.key] === option
                                    }
                                    onSelect={(option) =>
                                        setDonorFilters((current) => ({
                                            ...current,
                                            [submenu.key]: option,
                                        }))
                                    }
                                    closeDropdown={closeDropdown}
                                />
                            ))}
                        </div>
                    }
                />
            ),
        },
    ]

    const {
        query: searchQuery,
        search,
        onSearch,
    } = usePaginatedSearch('/actblue/donors', zActBlueDonor, {
        search: { sort: SortDirection.ASC },
    })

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
                sidebarList={{
                    search: { search, onSearch },
                    footer: {
                        page: search.page ?? 0,
                        pageSize: search.limit ?? 25,
                        count: resultCount,
                        isPending: searchQuery.isPending,
                        onPageChange: (nextPage: number) =>
                            onSearch({ ...search, page: nextPage }),
                    },
                    filters: sidebarFilters,
                }}
                prominentHeaderButton={{
                    icon: <IoEllipsisVertical size={20} />,
                    menu: () => <SidebarListFilters {...sidebarFilters} />,
                }}
                sidebarBody={
                    <div
                        className={styles.sidebarContent}
                        data-dropdown-boundary
                    >
                        <div className={styles.filterTagsWrapper}>
                            <FilterTags
                                tags={filterTags}
                                activeTag={activeFilterTag}
                                onChange={setActiveFilterTag}
                            />
                        </div>
                        <SidebarBody<ActBlueDonor>
                            items={donors}
                            isLoading={searchQuery.isPending}
                            error={searchQuery.error}
                            selectedKey={selectedEmail}
                            renderItem={(donor) => ({
                                key: donor.email,
                                label: makeTitle(donor),
                                href: `/volunteer_dashboard/panels/donors?email=${donor.email}`,
                                onClick: (event) => {
                                    event.preventDefault()
                                    handleSelectItem(donor)
                                    setSidebarMobileVisible(false)
                                },
                            })}
                        />
                    </div>
                }
            >
                <div className={styles.detailPane}>
                    <MobileSidebarBackButton
                        label="Donors"
                        sidebarMobileVisible={sidebarMobileVisible}
                        onBack={() => setSidebarMobileVisible(true)}
                    />
                    {selectedEmail == null && (
                        <div className={styles.emptyState}>
                            No donor selected
                        </div>
                    )}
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
