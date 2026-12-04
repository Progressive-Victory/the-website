'use client'

import { renderVolunteerDashboardUnselectedDetail } from './home'
import styles from './page.module.css'
import { ProtectedPage } from '@/components/ProtectedPage'
import { DiscordAvatar } from '@/components/common/DiscordAvatar'
import { NavigationStack } from '@/components/common/navigation_stack/NavigationStack'
import { Detail } from '@/components/common/navigation_stack/detail/Detail'
import { NavigationButton } from '@/components/common/navigation_stack/navigation_button/NavigationButton'
import { Sidebar } from '@/components/common/navigation_stack/sidebar/Sidebar'
import { Header } from '@/components/layout/Header'
import { PermissionIds } from '@/models'
import { useEndorsementQueries, usePositionQueries } from '@/queries'
import { hasPermission, usePaginatedSearch, useCurrentUser } from '@/util/hooks'
import { useQuery } from '@tanstack/react-query'
import { usePathname, useSearchParams } from 'next/navigation'
import {
    zActBlueDonationPacket,
    zActBlueDonor,
    zPermission,
    zRole,
    zUser,
} from 'pv-contracts/data'
import { MembershipSearchRequest } from 'pv-contracts/requests'
import { zMembershipsResponsePacket } from 'pv-contracts/responses'
import { Suspense, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { FaDonate, FaUserShield, FaUserTag, FaUsers } from 'react-icons/fa'
import {
    FaClipboardUser,
    FaDollarSign,
    FaCheckToSlot,
    FaMoneyBills,
    FaMapLocationDot,
    FaMoneyCheckDollar,
    FaSitemap,
} from 'react-icons/fa6'
import type { IconType } from 'react-icons/lib'
import { useMediaQuery } from 'usehooks-ts'

interface DashboardGroupChildConfigItem {
    key: string
    label: string
    href: `/volunteer_dashboard/panels/${string}`
    icon?: IconType
    count?: number
    permission?: number
}

interface DashboardPanelConfigItem {
    href: `/volunteer_dashboard/panels/${string}`
    key: string
    label: string
    icon: IconType
    count?: number
    permission?: number
    buttonType?: 'default' | 'group'
    groupChildren?: DashboardGroupChildConfigItem[]
}

const membershipCountSearch: MembershipSearchRequest = {
    limit: 1,
    isMember: true,
}

export default function Layout({ children }: { children: ReactNode }) {
    return (
        <Suspense fallback={null}>
            <LayoutContent>{children}</LayoutContent>
        </Suspense>
    )
}

function LayoutContent({ children }: { children: ReactNode }) {
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const welcomeParam = searchParams.get('from') === 'welcome'
    const [previousPathName, setPreviousPathName] = useState(pathname)
    const positionQueries = usePositionQueries()
    const endorsementQueries = useEndorsementQueries()
    const [showWelcome, setShowWelcome] = useState(
        pathname === '/volunteer_dashboard' && welcomeParam
    )
    const users = usePaginatedSearch('/users', zUser, { search: { limit: 0 } })
    const roles = usePaginatedSearch('/roles', zRole, { search: { limit: 0 } })
    const permissions = usePaginatedSearch('/permissions', zPermission, {
        search: { limit: 0 },
    })
    const donors = usePaginatedSearch('/actblue/donors', zActBlueDonor, {
        search: { limit: 0 },
    })
    const contributions = usePaginatedSearch(
        '/actblue/contributions',
        zActBlueDonationPacket,
        { search: { limit: 0 } }
    )
    const memberships = usePaginatedSearch(
        '/actblue/memberships',
        zMembershipsResponsePacket,
        { search: membershipCountSearch }
    )
    const positionHierarchy = useQuery({
        queryKey: ['positionHierarchy'],
        queryFn: positionQueries.getPositionHierarchy,
        enabled: positionQueries.ready,
    })
    const endorsements = useQuery({
        queryKey: ['endorsements'],
        queryFn: ({ signal }) => endorsementQueries.getEndorsements({ signal }),
        enabled: endorsementQueries.ready,
    })

    const positionCount = positionHierarchy.data?.positions?.length

    const currentUser = useCurrentUser()
    const isDesktop = useMediaQuery('(min-width: 64rem)')
    const discordUser = currentUser.data?.discordUsers?.[0]

    function buildDisplayName(): string {
        return (
            `${currentUser.data?.firstName ?? ''} ${currentUser.data?.lastName ?? ''}`.trim() ||
            (discordUser?.username ? `@${discordUser.username}` : 'User')
        )
    }

    const displayName = buildDisplayName()

    const canView = (permission?: number) => {
        if (permission == null) return true
        const user = currentUser.data
        return user != null && hasPermission(user, permission)
    }

    const dashboardPanelConfig: DashboardPanelConfigItem[] = [
        {
            key: 'members',
            label: 'Members',
            href: '/volunteer_dashboard/panels/members',
            icon: FaUsers,
            count: users.query.data?.count,
            permission: PermissionIds.VIEW_MEMBER_PANEL,
        },
        {
            key: 'fundraising',
            label: 'Fundraising',
            href: '/volunteer_dashboard/panels/fundraising',
            icon: FaDonate,
            permission: PermissionIds.VIEW_FUNDRAISING_PANEL,
            buttonType: 'group',
            groupChildren: [
                {
                    key: 'donors',
                    label: 'Donors',
                    href: '/volunteer_dashboard/panels/donors',
                    icon: FaDollarSign,
                    count: donors.query.data?.count,
                    permission: PermissionIds.VIEW_DONORS_PANEL,
                },
                {
                    key: 'contributions',
                    label: 'Contributions',
                    href: '/volunteer_dashboard/panels/contributions',
                    icon: FaMoneyBills,
                    count: contributions.query.data?.count,
                    permission: PermissionIds.VIEW_CONTRIBUTIONS_PANEL,
                },
                {
                    key: 'membership',
                    label: 'Membership',
                    href: '/volunteer_dashboard/panels/membership',
                    icon: FaMoneyCheckDollar,
                    count: memberships.query.data?.count,
                    permission: PermissionIds.VIEW_MEMBERSHIPS_PANEL,
                },
            ],
        },
        {
            key: 'map',
            label: 'Map',
            href: '/volunteer_dashboard/panels/map',
            icon: FaMapLocationDot,
            permission: PermissionIds.VIEW_FUNDRAISING_PANEL,
        },
        {
            key: 'positions',
            label: 'Positions',
            href: '/volunteer_dashboard/panels/positions',
            icon: FaClipboardUser,
            count: positionCount,
            permission: PermissionIds.VIEW_POSITIONS_PANEL,
        },
        {
            key: 'roles',
            label: 'Roles',
            href: '/volunteer_dashboard/panels/roles',
            icon: FaUserTag,
            count: roles.query.data?.count,
            permission: PermissionIds.VIEW_ROLES_PANEL,
        },
        {
            key: 'permissions',
            label: 'Permissions',
            href: '/volunteer_dashboard/panels/permissions',
            icon: FaUserShield,
            count: permissions.query.data?.count,
        },
        {
            key: 'chart',
            label: 'Chart',
            href: '/volunteer_dashboard/panels/chart',
            icon: FaSitemap,
            permission: PermissionIds.VIEW_POSITIONS_PANEL,
        },
        {
            key: 'endorsements',
            label: 'Endorsements',
            href: '/volunteer_dashboard/panels/endorsements',
            icon: FaCheckToSlot,
            count: endorsements.data?.length,
            permission: PermissionIds.VIEW_ENDORSEMENT_PANEL,
        },
    ]

    useEffect(() => {
        setPreviousPathName(pathname)
    }, [pathname])

    useEffect(() => {
        if (pathname !== '/volunteer_dashboard') {
            setShowWelcome(false)
            return
        }

        if (!welcomeParam) return

        const cleanSearchParams = new URLSearchParams(searchParams.toString())
        cleanSearchParams.delete('from')

        const cleanSearch = cleanSearchParams.toString()
        window.history.replaceState(
            window.history.state,
            '',
            `${pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`
        )
    }, [pathname, searchParams, welcomeParam])

    const currentTopLevelIndex = dashboardPanelConfig.findIndex(
        (panel) => panel.href === pathname
    )
    const previousTopLevelIndex = dashboardPanelConfig.findIndex(
        (panel) => panel.href === previousPathName
    )

    const activePanelLabel = dashboardPanelConfig
        .flatMap((panel) => [
            { href: panel.href, label: panel.label },
            ...(panel.groupChildren ?? []).map((groupChild) => ({
                href: groupChild.href,
                label: groupChild.label,
            })),
        ])
        .find((panel) => panel.href === pathname)?.label

    const isPanelSelected = pathname.startsWith('/volunteer_dashboard/panels/')

    const renderSidebar = () => (
        <Sidebar
            className={styles.sidebar}
            variant="minimal"
            showScrollbar={false}
            showSelectionIndicator
            label="Volunteer Dashboard"
            featured={
                <NavigationButton
                    buttonType="account"
                    href={
                        isDesktop
                            ? '/volunteer_dashboard'
                            : '/volunteer_dashboard/panels/members'
                    }
                    icon={
                        <DiscordAvatar
                            discordUserId={discordUser?.id}
                            imageId={discordUser?.image}
                            size={40}
                        />
                    }
                    label={displayName}
                    resetPanelHistoryOnClick={!isDesktop}
                    subtitle={
                        discordUser?.username
                            ? `@${discordUser.username}`
                            : undefined
                    }
                />
            }
        >
            {dashboardPanelConfig.map((panel) => (
                <NavigationButton
                    key={panel.key}
                    active={pathname === panel.href}
                    href={panel.href}
                    label={panel.label}
                    icon={panel.icon}
                    tag={{ count: panel.count }}
                    buttonType={panel.buttonType}
                    disabled={!canView(panel.permission)}
                    locked={panel.groupChildren?.every(
                        (groupChild) => !canView(groupChild.permission)
                    )}
                    indicatorDirection={
                        pathname === panel.href &&
                        currentTopLevelIndex !== -1 &&
                        previousTopLevelIndex !== -1 &&
                        previousPathName !== pathname
                            ? currentTopLevelIndex > previousTopLevelIndex
                                ? 'down'
                                : 'up'
                            : 'none'
                    }
                    hasActiveGroupChild={Boolean(
                        panel.groupChildren?.some(
                            (groupChild) => pathname === groupChild.href
                        )
                    )}
                    groupContent={panel.groupChildren?.map((groupChild) => (
                        <NavigationButton
                            key={groupChild.key}
                            active={pathname === groupChild.href}
                            href={groupChild.href}
                            label={groupChild.label}
                            icon={groupChild.icon}
                            tag={{
                                count: groupChild.count,
                            }}
                            disabled={!canView(groupChild.permission)}
                            resetPanelHistoryOnClick
                        />
                    ))}
                    resetPanelHistoryOnClick
                />
            ))}
        </Sidebar>
    )

    const renderWholePage = () => (
        <ProtectedPage
            requiredPermissions={[PermissionIds.VOLUNTEER_DASHBOARD_ACCESS]}
        >
            <div className={styles.root}>
                <Header />

                <NavigationStack
                    className={styles.navigationStack}
                    isSelected={isPanelSelected}
                    sidebar={renderSidebar()}
                    detail={
                        <Detail
                            bodyType="panel"
                            label={activePanelLabel}
                            body={children}
                        />
                    }
                    unselected={renderVolunteerDashboardUnselectedDetail({
                        showWelcome,
                        currentUserName: displayName,
                        currentUserHandle:
                            currentUser.data?.discordUsers?.[0]?.username,
                        currentUserDiscordId:
                            currentUser.data?.discordUsers?.[0]?.id,
                        currentUserDiscordImage:
                            currentUser.data?.discordUsers?.[0]?.image,
                        userCount: users.query.data?.count,
                        donorCount: donors.query.data?.count,
                        contributionCount: contributions.query.data?.count,
                        membershipCount: memberships.query.data?.count,
                        roleCount: roles.query.data?.count,
                        permissionCount: permissions.query.data?.count,
                        positionCount,
                        endorsementCount: endorsements.data?.length,
                        canView,
                    })}
                />
            </div>
        </ProtectedPage>
    )

    return renderWholePage()
}
