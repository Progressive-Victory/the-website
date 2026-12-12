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
