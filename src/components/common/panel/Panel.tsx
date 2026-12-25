import styles from './Panel.module.css'
import {
    SidebarListFilters,
    SidebarListFooter,
    SidebarListSearch,
    type SidebarListFiltersConfig,
    type SidebarListFooterProps,
    type SidebarListSearchProps,
} from './sidebar_list/SidebarList'
import {
    SidebarFilterTags,
    type SidebarFilterTagsConfig,
} from './sidebar_list/filter_tags/SidebarFilterTags'
import { NavigationStack } from '@/components/common/navigation_stack'
import {
    NavigationStackWidthContext,
    useElementWidth,
    useIsContainerDesktop,
} from '@/components/common/navigation_stack/NavigationStack.helpers'
import { Detail } from '@/components/common/navigation_stack/detail/Detail'
import { PanelBackButton } from '@/components/common/navigation_stack/detail/PanelBackButton'
import {
    Sidebar,
    type SidebarHeaderButtonConfig,
} from '@/components/common/navigation_stack/sidebar/Sidebar'
import { SidebarToggleButton } from '@/components/common/navigation_stack/sidebar/SidebarToggleButton'
import type { SearchBarFilterContent } from '@/components/common/searchbar'
import { StateView } from '@/components/common/state_view/StateView'
import { cn } from '@/util'
import type { ReactNode } from 'react'
import { useRef, useState } from 'react'
import type { IconType } from 'react-icons'

/*
 * How To Use:
 *
 * The standard volunteer dashboard panel shell. It lays out an optional
 * sidebar (list of items) next to a detail area (the selected item) and
 * handles the desktop/mobile layout, sidebar collapse toggle and back
 * buttons for you. Put a page's detail content in children.
 *
 * Wrap it in ProtectedPanel when the panel needs a permission.
 *
 *
 *
 * PanelProps:
 * - label: Panel name, shown as the sidebar title and used for aria labels.
 * - children: The detail area content (forms, lists, views).
 * - includeSidebar: Show the sidebar. Without it only the detail area shows.
 * - includeHeader: Show the detail header row (back button, headerLeft/Right).
 * - largeTitle: Use the large sidebar title.
 * - hideSidebarHeaderLabel: Hide the sidebar title text.
 *
 * Sidebar list (the common case, built from SidebarList pieces):
 * - sidebarList.search: Search bar props ({ search, onSearch }).
 * - sidebarList.filters: SidebarListFilters config, shown in the search
 *   bar's filter menu (sort, page size, filter sub-menus).
 * - sidebarList.filterTags: Quick filter pills above the list.
 * - sidebarList.footer: Pagination footer ({ page, pageSize, count, ... }).
 * - sidebarBody: The list itself, usually a <SidebarBody />.
 *
 * Sidebar overrides (use instead of sidebarList for custom content):
 * - sidebarSearch / sidebarFooter / sidebarFilterContent: Replace the
 *   generated search bar, footer or filter menu.
 * - sidebarFilterOpen / onSidebarFilterOpenChange: Control the filter menu.
 *
 * Sidebar layout:
 * - sidebarWidth / collapsedSidebarWidth: CSS widths.
 * - collapsedSidebarMode: 'hidden' (default) or 'compact' (icon strip).
 * - sidebarTogglePlacement: 'header' or 'footer' collapse toggle.
 * - showSidebarFooterWhenCollapsed / showSidebarBorderWhenCollapsed.
 * - sidebarMobileVisible: On mobile, show the sidebar (true) or the detail.
 * - showScrollbar, sidebarClassName.
 *
 * Sidebar header slots:
 * - prominentHeaderButton: Button with a menu next to the title
 *   ({ icon, label, menu }), e.g. a "More options" DropdownMenuList.
 * - prominentHeader / prominentHeaderLeft / prominentHeaderRight: Custom
 *   header content and side slots.
 *
 * Detail area:
 * - emptyDetail: { selected, icon?, title?, hint? }. Shows an empty state
 *   while nothing is selected; children stay mounted but hidden.
 * - headerLead / headerLeft / headerRight: Detail header slots (needs
 *   includeHeader). headerLead defaults to the back button.
 * - footer: Content pinned to the bottom of the detail area.
 *
 *
 *
 * Example usage:
 *
 * <ProtectedPanel label="Roles" requiredPermissions={[PermissionIds.VIEW_ROLES_PANEL]}>
 *     <Panel
 *         label="Roles"
 *         includeSidebar
 *         largeTitle
 *         sidebarMobileVisible={sidebarMobileVisible}
 *         emptyDetail={{
 *             selected: selectedId != null,
 *             icon: FaUserShield,
 *             title: 'No role selected',
 *         }}
 *         sidebarList={{
 *             search: { search, onSearch },
 *             filters: sidebarFilters,
 *             footer: { page, pageSize, count, onPageChange },
 *         }}
 *         prominentHeaderButton={{
 *             icon: <IoEllipsisVertical size={20} />,
 *             menu: () => <SidebarListFilters {...sidebarFilters} />,
 *         }}
 *         sidebarBody={
 *             <SidebarBody<Role>
 *                 items={roles}
 *                 selectedKey={selectedId}
 *                 renderItem={(role) => ({ key: role.id, label: role.name, href, onClick })}
 *             />
 *         }
 *     >
 *         <RoleDetails roleId={selectedId} />
 *     </Panel>
 * </ProtectedPanel>
 *
 */

export interface SidebarListConfig {
    search?: SidebarListSearchProps
    filters?: SidebarListFiltersConfig
    filterTags?: SidebarFilterTagsConfig
    footer?: SidebarListFooterProps
}

export interface PanelEmptyDetailConfig {
    selected: boolean
    icon?: IconType
    title?: string
    hint?: string
}

export interface PanelProps {
    children: ReactNode
    label?: string
    includeHeader?: boolean
    includeSidebar?: boolean
    largeTitle?: boolean
    hideSidebarHeaderLabel?: boolean
    sidebarList?: SidebarListConfig
    emptyDetail?: PanelEmptyDetailConfig
    sidebarSearch?: ReactNode
    sidebarFooter?: ReactNode
    showSidebarFooterWhenCollapsed?: boolean
    showSidebarBorderWhenCollapsed?: boolean
    sidebarWidth?: string
    collapsedSidebarWidth?: string
    showScrollbar?: boolean
    sidebarClassName?: string
    sidebarBody?: ReactNode
    sidebarMobileVisible?: boolean
    sidebarFilterOpen?: boolean
    onSidebarFilterOpenChange?: (open: boolean) => void
    sidebarFilterContent?: ReactNode
    collapsedSidebarMode?: 'compact' | 'hidden'
    sidebarTogglePlacement?: 'header' | 'footer'
    prominentHeader?: ReactNode
    prominentHeaderLeft?: ReactNode
    prominentHeaderRight?: ReactNode
    prominentHeaderButton?: SidebarHeaderButtonConfig
    headerLead?: ReactNode
    headerLeft?: ReactNode
    headerRight?: ReactNode
    footer?: ReactNode
}

export function Panel({
    children,
    label,
    includeHeader = false,
    includeSidebar = false,
    largeTitle = false,
    hideSidebarHeaderLabel = false,
    sidebarList,
    emptyDetail,
    sidebarSearch,
    sidebarFooter,
    showSidebarFooterWhenCollapsed = true,
    showSidebarBorderWhenCollapsed = false,
    sidebarWidth,
    collapsedSidebarWidth,
    showScrollbar = true,
    sidebarClassName,
    sidebarBody,
    sidebarMobileVisible,
    sidebarFilterOpen,
    onSidebarFilterOpenChange,
    sidebarFilterContent,
    collapsedSidebarMode = 'hidden',
    sidebarTogglePlacement,
    prominentHeader,
    prominentHeaderLeft,
    prominentHeaderRight,
    prominentHeaderButton,
    headerLead,
    headerLeft,
    headerRight,
    footer,
}: PanelProps) {
    const panelLabel = label ?? 'Panel'
    const [isSidebarOpen, setIsSidebarOpen] = useState(true)
    const contentRef = useRef<HTMLDivElement>(null)
    const contentWidth = useElementWidth(contentRef)
    const isDesktop = useIsContainerDesktop(contentWidth)
    const showHeader = includeHeader
    const showEmptyDetail = emptyDetail != null && !emptyDetail.selected

    const resolveSidebarToggle = () => {
        const resolvedSidebarTogglePlacement =
            sidebarTogglePlacement ??
            (collapsedSidebarMode === 'hidden' ? 'header' : 'footer')
        const showOverlaySidebarToggle =
            includeSidebar &&
            resolvedSidebarTogglePlacement === 'header' &&
            isDesktop
        const shiftHeaderLeftForToggle =
            showOverlaySidebarToggle && !isSidebarOpen
        return {
            resolvedSidebarTogglePlacement,
            showOverlaySidebarToggle,
            shiftHeaderLeftForToggle,
        }
    }
    const {
        resolvedSidebarTogglePlacement,
        showOverlaySidebarToggle,
        shiftHeaderLeftForToggle,
    } = resolveSidebarToggle()

    const resolveHeaderSlots = () => {
        // Back button: in prominent header on mobile with sidebar, otherwise in detail header
        const mobileSidebar = includeSidebar && !isDesktop
        const defaultHeaderLead = mobileSidebar ? null : includeSidebar ? (
            <PanelBackButton showOnDesktop />
        ) : (
            <PanelBackButton />
        )
        return {
            resolvedHeaderLead: headerLead ?? defaultHeaderLead,
            resolvedProminentHeaderLeft:
                prominentHeaderLeft ??
                (mobileSidebar ? <PanelBackButton /> : undefined),
        }
    }
    const { resolvedHeaderLead, resolvedProminentHeaderLeft } =
        resolveHeaderSlots()

    const resolveSidebarSlots = () => {
        const resolvedSidebarFooter =
            sidebarFooter ??
            (sidebarList?.footer && (
                <SidebarListFooter {...sidebarList.footer} />
            ))
        const listFilters = sidebarList?.filters
        const searchFilterContent: SearchBarFilterContent | undefined =
            sidebarList?.search?.filterContent ??
            sidebarFilterContent ??
            (listFilters && <SidebarListFilters {...listFilters} />)
        const resolvedSidebarSearch =
            sidebarSearch ??
            (sidebarList?.search && (
                <SidebarListSearch
                    {...sidebarList.search}
                    resultCount={
                        sidebarList.search.resultCount ??
                        sidebarList.footer?.count
                    }
                    filterContent={searchFilterContent}
                />
            ))
        const filterTags = sidebarList?.filterTags
        const resolvedSidebarBody = filterTags ? (
            <div className={styles.sidebarContent} data-dropdown-boundary>
                <SidebarFilterTags {...filterTags} />
                {sidebarBody}
            </div>
        ) : (
            sidebarBody
        )
        return {
            resolvedSidebarFooter,
            resolvedSidebarSearch,
            resolvedSidebarBody,
        }
    }
    const {
        resolvedSidebarFooter,
        resolvedSidebarSearch,
        resolvedSidebarBody,
    } = resolveSidebarSlots()
    const renderPanel = () => (
        <NavigationStackWidthContext.Provider value={contentWidth}>
            <div
                ref={contentRef}
                className={styles.content}
                aria-label={panelLabel}
            >
                {includeSidebar && (
                    <NavigationStack
                        overlay={
                            showOverlaySidebarToggle && (
                                <SidebarToggleButton
                                    isOpen={isSidebarOpen}
                                    onToggle={() =>
                                        setIsSidebarOpen(
                                            (previous) => !previous
                                        )
                                    }
                                />
                            )
                        }
                        sidebar={
                            <Sidebar
                                className={sidebarClassName}
                                variant="prominent"
                                width={sidebarWidth}
                                collapsedWidth={collapsedSidebarWidth}
                                collapsedMode={collapsedSidebarMode}
                                mobileVisible={sidebarMobileVisible}
                                showScrollbar={showScrollbar}
                                open={isSidebarOpen}
                                onOpenChange={setIsSidebarOpen}
                                showFooterToggle={
                                    resolvedSidebarTogglePlacement === 'footer'
                                }
                                showFooterWhenCollapsed={
                                    showSidebarFooterWhenCollapsed
                                }
                                showBorderWhenCollapsed={
                                    showSidebarBorderWhenCollapsed
                                }
                                reserveHeaderToggleSpace={
                                    resolvedSidebarTogglePlacement === 'header'
                                }
                                label={panelLabel}
                                header={{
                                    mode: includeHeader ? 'shown' : 'hidden',
                                    label: hideSidebarHeaderLabel
                                        ? ''
                                        : panelLabel,
                                    largeTitle,
                                    search: resolvedSidebarSearch,
                                    filters: {
                                        open: sidebarFilterOpen,
                                        onOpenChange: onSidebarFilterOpenChange,
                                    },
                                    content: prominentHeader,
                                    left: resolvedProminentHeaderLeft,
                                    right: prominentHeaderRight,
                                    button: prominentHeaderButton,
                                }}
                                footer={resolvedSidebarFooter}
                            >
                                {resolvedSidebarBody}
                            </Sidebar>
                        }
                        detail={
                            <Detail
                                bodyType="panel"
                                label={panelLabel}
                                body={
                                    <>
                                        {showHeader && (
                                            <PanelHeader
                                                panelLabel={panelLabel}
                                                shiftForOverlayToggle={
                                                    shiftHeaderLeftForToggle
                                                }
                                                headerLead={resolvedHeaderLead}
                                                headerLeft={headerLeft}
                                                headerRight={headerRight}
                                            />
                                        )}
                                        {showEmptyDetail && (
                                            <StateView
                                                className={styles.emptyDetail}
                                                icon={emptyDetail.icon}
                                                emptyTitle={
                                                    emptyDetail.title ??
                                                    'Nothing selected'
                                                }
                                                emptyHint={
                                                    emptyDetail.hint ??
                                                    'Pick an item from the list to see its details.'
                                                }
                                            />
                                        )}
                                        <div
                                            className={cn(
                                                styles.detailChildren,
                                                showEmptyDetail &&
                                                    styles.detailChildrenHidden
                                            )}
                                        >
                                            {children}
                                        </div>
                                        {footer && (
                                            <PanelFooter>{footer}</PanelFooter>
                                        )}
                                    </>
                                }
                            />
                        }
                    />
                )}
                {!includeSidebar && (
                    <>
                        {showHeader && (
                            <PanelHeader
                                panelLabel={panelLabel}
                                shiftForOverlayToggle={false}
                                headerLead={resolvedHeaderLead}
                                headerLeft={headerLeft}
                                headerRight={headerRight}
                            />
                        )}
                        {children}
                        {footer && <PanelFooter>{footer}</PanelFooter>}
                    </>
                )}
            </div>
        </NavigationStackWidthContext.Provider>
    )

    return renderPanel()
}

export default Panel

interface PanelHeaderProps {
    panelLabel: string
    shiftForOverlayToggle?: boolean
    headerLead?: ReactNode
    headerLeft?: ReactNode
    headerRight?: ReactNode
}

function PanelHeader({
    panelLabel,
    shiftForOverlayToggle = false,
    headerLead,
    headerLeft,
    headerRight,
}: PanelHeaderProps): ReactNode {
    return (
        <div className={styles.panelHeader}>
            <div
                className={cn(
                    styles.panelHeaderLeft,
                    shiftForOverlayToggle && styles.panelHeaderLeftShifted
                )}
            >
                {headerLead}
                {headerLeft ?? (
                    <div className={styles.breadcrumbs}>
                        <span className={styles.prominentBreadcrumb}>
                            Volunteer Dashboard
                        </span>
                        <span className={styles.breadcrumbSeperator}>/</span>
                        <span className={styles.panelBreadcrumb}>
                            {panelLabel}
                        </span>
                    </div>
                )}
            </div>
            <div className={styles.panelHeaderRight}>
                {headerRight ?? (
                    <div className={styles.panelTimestamp}>
                        Last Updated: N/A
                    </div>
                )}
            </div>
        </div>
    )
}

interface PanelFooterProps {
    children?: ReactNode
}

function PanelFooter({ children }: PanelFooterProps): ReactNode {
    return <div className={styles.panelFooter}>{children}</div>
}
