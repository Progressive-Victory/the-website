'use client'

import { EndorsementBanner } from './components/EndorsementBanner'
import { useEndorsementFilters } from './endorsementFilters'
import styles from './page.module.css'
import { DetailView } from './panel_views/DetailView'
import { HistoryView } from './panel_views/HistoryView'
import { MobileSidebarBackButton } from '@/app/volunteer_dashboard/layout/MobileSidebarBackButton'
import { EndorsementAvatar } from '@/components/common'
import { FormControls, FormState } from '@/components/common/forms'
import Panel from '@/components/common/panel/Panel'
import { ProtectedPanel } from '@/components/common/panel/ProtectedPanel'
import { SidebarBody } from '@/components/common/panel/sidebar_list/SidebarBody'
import {
    type SidebarListFieldOption,
    type SidebarListFiltersProps,
} from '@/components/common/panel/sidebar_list/SidebarList'
import { TabBar, TabSpec } from '@/components/common/tab_bar/TabBar'
import {
    ENDORSEMENT_TYPE_LABELS,
    INITIATIVE_TYPE_LABELS,
    PermissionIds,
    getRelevantElectionDate,
    getStateLabel,
} from '@/models'
import { useEndorsementQueries } from '@/queries'
import { cn } from '@/util'
import {
    hasPermission,
    useCurrentUser,
    useOptimisticDelete,
    useOptimisticUpdate,
    useUnpaginatedSearch,
} from '@/util/hooks'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
    BackgroundColor,
    Endorsement,
    ElectionStatus,
    EndorsementType,
    InitiativeType,
} from 'pv-contracts/data'
import { SortDirection } from 'pv-contracts/requests'
import { useRef, useState } from 'react'
import { FaAward } from 'react-icons/fa'
import { FaRegPenToSquare } from 'react-icons/fa6'

const blankEndorsement: Endorsement = {
    id: -1,
    name: '',
    state: '',
    jurisdiction: null,
    endorsementDate: null,
    endorsementReason: '',
    endorsementPublished: false,
    incumbent: false,
    handleHref: null,
    handle: null,
    quote: null,
    websiteHref: null,
    donateHref: null,
    isPvMember: false,
    imgHref: null,
    primaryElectionDate: null,
    generalElectionDate: null,
    initiativeLevel: InitiativeType.None,
    endorsementLevel: EndorsementType.None,
    avatarBgColor: BackgroundColor.Blue,
    electionStatus: ElectionStatus.NoElection,
}

const endorsementSortFields: SidebarListFieldOption[] = [
    { value: 'name', label: 'Name', kind: 'alphabetical' },
    {
        value: 'primaryElectionDate',
        label: 'Primary Date',
        kind: 'chronological',
    },
    {
        value: 'generalElectionDate',
        label: 'General Date',
        kind: 'chronological',
    },
]

type EndorsementTabKey = 'detail' | 'history'

const endorsementTabs: TabSpec[] = [
    { key: 'detail', label: 'Detail' },
    { key: 'history', label: 'History' },
]

const electionDateFormat = Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeZone: 'UTC',
})

const makeDateTag = (endorsement: Endorsement) => {
    const electionDate = getRelevantElectionDate(endorsement)
    if (!electionDate) return undefined

    return electionDateFormat.format(electionDate)
}

const endorsementLevelTagClass: Record<EndorsementType, string | undefined> = {
    [EndorsementType.PVPledge]: styles.tagPurple,
    [EndorsementType.Endorsement]: styles.tagGreen,
    [EndorsementType.Recommendation]: styles.tagRed,
    [EndorsementType.Unendorsed]: styles.tagDarkRed,
    [EndorsementType.None]: styles.tagDefault,
}

const initiativeLevelTagClass: Record<InitiativeType, string | undefined> = {
    [InitiativeType.State]: styles.tagOrange,
    [InitiativeType.National]: styles.tagBlue,
    [InitiativeType.None]: styles.tagDefault,
}

const makeLevelTags = (endorsement: Endorsement) => [
    {
        label:
            endorsement.endorsementLevel === EndorsementType.None
                ? 'No Endorsement'
                : ENDORSEMENT_TYPE_LABELS[endorsement.endorsementLevel],
        className: cn(
            styles.sidebarLevelTag,
            endorsementLevelTagClass[endorsement.endorsementLevel]
        ),
    },
    {
        label:
            endorsement.initiativeLevel === InitiativeType.None
                ? 'No Initiative'
                : INITIATIVE_TYPE_LABELS[endorsement.initiativeLevel],
        className: cn(
            styles.sidebarLevelTag,
            initiativeLevelTagClass[endorsement.initiativeLevel]
        ),
    },
]

export default function Page() {
    const queryClient = useQueryClient()
    const endorsementQueries = useEndorsementQueries()
    const currentUser = useCurrentUser()
    const canEditEndorsements =
        !!currentUser.data &&
        hasPermission(currentUser.data, PermissionIds.EDIT_ENDORSEMENTS)

    const [selectedEndorsement, setSelectedEndorsement] =
        useState<Endorsement | null>(null)
    const [formState, setFormState] = useState<FormState<Endorsement> | null>(
        null
    )
    const [selectedTab, setSelectedTab] = useState<EndorsementTabKey>('detail')
    const [sidebarMobileVisible, setSidebarMobileVisible] = useState(true)

    const endorsementsQuery = useQuery({
        queryKey: ['endorsements'],
        queryFn: ({ signal }) => endorsementQueries.getEndorsements({ signal }),
        enabled: endorsementQueries.ready,
    })

    const {
        tags: endorsementFilterTags,
        activeTag: activeFilterTag,
        setActiveTag: setActiveFilterTag,
        filteredEndorsements,
    } = useEndorsementFilters(endorsementsQuery.data ?? [])

    const {
        items: endorsements,
        count: endorsementCount,
        search,
        onSearch,
    } = useUnpaginatedSearch({
        items: filteredEndorsements,
        initialSearch: {
            sort: SortDirection.ASC,
            sortField: 'name',
            limit: 25,
        },
        onFilter: (endorsement, query) =>
            endorsement.name
                .toLocaleLowerCase()
                .includes(query.toLocaleLowerCase()),
        onSort: (a, b, field) => {
            if (
                field === 'primaryElectionDate' ||
                field === 'generalElectionDate'
            ) {
                const aDate =
                    (field === 'primaryElectionDate'
                        ? a.primaryElectionDate
                        : a.generalElectionDate
                    )?.getTime() ?? 0
                const bDate =
                    (field === 'primaryElectionDate'
                        ? b.primaryElectionDate
                        : b.generalElectionDate
                    )?.getTime() ?? 0
                return aDate - bDate
            }

            return a.name.localeCompare(b.name)
        },
    })

    const updateEndorsementsCache = (id: number, value: Endorsement | null) => {
        queryClient.setQueryData(['endorsements'], (res: Endorsement[]) => {
            const list = [...(res ?? [])]
            const currIndex = list.findIndex((e) => e.id == id)

            if (currIndex >= 0) list.splice(currIndex, 1)
            if (value) list.splice(currIndex >= 0 ? currIndex : 0, 0, value)
            return list
        })
    }

    const handleSelectItem = (value: Endorsement) => {
        if (value.id === selectedEndorsement?.id) return true

        if (formState?.mode === 'edit' || formState?.mode === 'create') {
            const proceed = confirm(
                'Are you sure you want to continue? All progress will be lost.'
            )
            if (!proceed) return false
        }

        setFormState(null)
        setSelectedEndorsement(value)
        setSelectedTab('detail')
        return true
    }

    const createMutation = useOptimisticUpdate<Endorsement>({
        mutationFn: ({ newValue }) =>
            endorsementQueries.createEndorsement(newValue),
        onChange: (value) => {
            setSelectedEndorsement(value)
            updateEndorsementsCache(blankEndorsement.id, value)
        },
    })

    const updateMutation = useOptimisticUpdate<Endorsement>({
        mutationFn: ({ newValue }) =>
            endorsementQueries.updateEndorsement(newValue.id, newValue),
        onChange: (value) => {
            setSelectedEndorsement(value)
            updateEndorsementsCache(value.id, value)
        },
    })

    const deleteMutation = useOptimisticDelete<Endorsement>({
        mutationFn: ({ currentValue }) =>
            endorsementQueries.deleteEndorsement(currentValue.id),
        onChange: (value, { currentValue }) => {
            setSelectedEndorsement(value ?? null)
            updateEndorsementsCache(currentValue.id, value ?? null)
        },
    })

    const handleCreate = () => blankEndorsement
    const formControls = useRef<FormControls>(null)

    const handleSave = (newEndorsement: Endorsement) => {
        const originalPublished =
            formState?.mode === 'create'
                ? blankEndorsement.endorsementPublished
                : selectedEndorsement?.endorsementPublished

        if (
            originalPublished !== undefined &&
            newEndorsement.endorsementPublished !== originalPublished
        ) {
            const proceed = confirm(
                newEndorsement.endorsementPublished
                    ? 'You will be publishing this publicly to the endorsement page. Are you sure you want to do that?'
                    : 'This will remove the endorsement from the public endorsement page. Are you sure you want to do that?'
            )
            if (!proceed) return false
        } else if (
            formState?.mode === 'edit' &&
            originalPublished === true &&
            newEndorsement.endorsementPublished
        ) {
            const proceed = confirm(
                'These changes will be reflected on the public endorsement page. Are you sure you want to do that?'
            )
            if (!proceed) return false
        }

        if (formState?.mode === 'create') {
            createMutation.mutate({
                currentValue: blankEndorsement,
                newValue: newEndorsement,
            })
        } else if (selectedEndorsement != null) {
            updateMutation.mutate({
                currentValue: selectedEndorsement,
                newValue: newEndorsement,
            })
        }

        return true
    }

    const handleDelete = () => {
        if (!selectedEndorsement) return

        const proceed = confirm(
            selectedEndorsement.endorsementPublished
                ? `This will permanently delete ${selectedEndorsement.name} and remove them from the public endorsement page. Are you sure you want to do that?`
                : `This will permanently delete ${selectedEndorsement.name}. Are you sure you want to do that?`
        )
        if (!proceed) return

        deleteMutation.mutate({
            currentValue: selectedEndorsement,
            newValue: undefined,
        })
    }

    const handleCancel = () => {
        if (formState?.mode === 'create') {
            setFormState(null)
            setSelectedEndorsement(null)
        } else if (formState?.mode === 'edit') {
            setFormState(null)
        }
    }

    const renderBanner = (formConnected: boolean) =>
        selectedEndorsement ? (
            <EndorsementBanner
                endorsement={formState?.form ?? selectedEndorsement}
                uploadImage={
                    formConnected ? endorsementQueries.uploadImage : undefined
                }
                editing={
                    formState?.mode === 'edit' || formState?.mode === 'create'
                }
                saving={createMutation.isPending || updateMutation.isPending}
                tabBar={
                    <TabBar
                        tabs={endorsementTabs}
                        value={selectedTab}
                        onChange={(key) =>
                            setSelectedTab(key as EndorsementTabKey)
                        }
                    />
                }
            />
        ) : undefined

    const sidebarFilters: SidebarListFiltersProps = {
        search,
        onSearch,
        sortFieldOptions: endorsementSortFields,
        defaultSortField: 'name',
        showSort: true,
        showLimit: true,
    }

    const titleFormState =
        formState?.mode === 'create'
            ? formState.form.name || 'Create New Endorsement'
            : (formState?.form?.name ??
              selectedEndorsement?.name ??
              'Endorsement')

    const renderWholePage = () => (
        <ProtectedPanel
            label="Endorsements"
            requiredPermissions={[PermissionIds.VIEW_ENDORSEMENT_PANEL]}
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
                label="Endorsements"
                showScrollbar={false}
                emptyDetail={{
                    selected:
                        selectedEndorsement != null ||
                        formState?.mode === 'create',
                    icon: FaAward,
                    title: 'No endorsement selected',
                    hint: 'Pick an endorsement from the list to see its details.',
                }}
                sidebarList={{
                    search: { search, onSearch },
                    footer: {
                        page: search.page ?? 0,
                        pageSize: search.limit ?? 25,
                        count: endorsementCount,
                        isPending: endorsementsQuery.isPending,
                        onPageChange: (nextPage: number) =>
                            onSearch({ ...search, page: nextPage }),
                    },
                    filters: sidebarFilters,
                    filterTags: {
                        tags: endorsementFilterTags,
                        activeTag: activeFilterTag,
                        onChange: setActiveFilterTag,
                    },
                }}
                prominentHeaderButton={{
                    icon: <FaRegPenToSquare size={20} />,
                    label: canEditEndorsements
                        ? 'Create Endorsement'
                        : 'Not Allowed To Create Endorsements',
                    disabled: !canEditEndorsements,
                    onClick: () => formControls.current?.create(),
                }}
                sidebarBody={
                    <SidebarBody<Endorsement>
                        items={endorsements}
                        isLoading={endorsementsQuery.isPending}
                        error={endorsementsQuery.error}
                        onRetry={() => void endorsementsQuery.refetch()}
                        selectedKey={selectedEndorsement?.id}
                        renderItem={(item) => ({
                            key: item.id,
                            label: item.name,
                            labelAddon: item.incumbent && '*',
                            labelAddonTooltip: 'Incumbent',
                            subtitle: getStateLabel(item.state),
                            tagLabel: makeDateTag(item),
                            tagClassName: styles.dateTag,
                            subTags: makeLevelTags(item),
                            icon: (
                                <EndorsementAvatar
                                    endorsement={item}
                                    size={40}
                                    badgeTooltipPosition="bottom"
                                    skeletonDelay={1000}
                                    className={styles.listAvatar}
                                />
                            ),
                            href: `/volunteer_dashboard/panels/endorsements?endorsementId=${item.id}`,
                            onClick: (event) => {
                                event.preventDefault()
                                const selected = handleSelectItem(item)
                                if (selected) {
                                    setSidebarMobileVisible(false)
                                }
                            },
                        })}
                    />
                }
            >
                <div className={styles.detailsPane}>
                    <MobileSidebarBackButton
                        label="Endorsements"
                        sidebarMobileVisible={sidebarMobileVisible}
                        onBack={() => setSidebarMobileVisible(true)}
                        className={styles.backButton}
                    />

                    {selectedTab !== 'detail' && renderBanner(false)}
                    {selectedTab === 'detail' && (
                        <DetailView
                            key={selectedEndorsement?.id ?? 'empty'}
                            beforeHeader={renderBanner(true)}
                            endorsement={selectedEndorsement}
                            title={titleFormState}
                            saving={
                                createMutation.isPending ||
                                updateMutation.isPending
                            }
                            onUpdate={setFormState}
                            onSave={handleSave}
                            onCreate={handleCreate}
                            showCreateButton={false}
                            controlsRef={formControls}
                            onDelete={handleDelete}
                            editDisabledReason={
                                canEditEndorsements
                                    ? undefined
                                    : 'Not Allowed To Edit Endorsements'
                            }
                            deleteDisabledReason={
                                canEditEndorsements
                                    ? undefined
                                    : 'Not Allowed To Delete Endorsements'
                            }
                            onCancel={handleCancel}
                            uploadImage={endorsementQueries.uploadImage}
                            className={styles.detailsContent}
                        />
                    )}
                    {selectedEndorsement && selectedTab === 'history' && (
                        <HistoryView />
                    )}
                </div>
            </Panel>
        </ProtectedPanel>
    )

    return renderWholePage()
}
