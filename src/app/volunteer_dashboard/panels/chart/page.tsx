'use client'

import { ChartModalHostContext } from './ChartModalPortal'
import {
    Position,
    PositionTypes,
    UserProfile,
    isGroupType,
    type Line,
    type BranchPoint,
} from './api/domain/chart.types'
import { reparentPosition } from './api/domain/chartDocument.operations'
import {
    lineError,
    lineEndpoints,
    usedBranchPoints,
    exclusiveSourceLines,
} from './api/domain/lineGraph'
import {
    createLine,
    splitBranch,
    mergeBranch,
    deleteBranch,
    deleteBranchPoint,
    pruneDetachedLines,
    simplifyLines,
    convertLinePoint,
} from './api/domain/lineOperations'
import { useChartEditor } from './api/editor/useChartEditor'
import { ChartCanvas, type ChartCanvasHandle } from './canvas/ChartCanvas'
import type {
    DirectionChevronMode,
    LinePointCoordinates,
} from './canvas/LineEditingContext'
import { insertLinePoint } from './canvas/linePoints'
import { canConnectPositions } from './canvas/positions.connections'
import {
    ChartToolbar,
    type ChartToolbarAction,
} from './canvas/toolbar/ChartToolbar'
import {
    ChartTooltip,
    type ChartTooltipAction,
    type FlowAnchor,
} from './canvas/tooltip/ChartTooltip'
import styles from './page.module.css'
import { GroupMembershipField } from './sidebar/GroupMembershipField'
import { LineDetails } from './sidebar/LineDetails'
import {
    MultiSelectionDetails,
    type ChartSelection,
} from './sidebar/MultiSelectionDetails'
import { OccupantsField } from './sidebar/OccupantsField'
import { PermissionsField } from './sidebar/PermissionsField'
import { PositionLinesField } from './sidebar/PositionLinesField'
import { SidebarFilterTags } from './sidebar/SidebarFilterTags'
import { SubordinatesField } from './sidebar/SubordinatesField'
import {
    groupTypeOptions,
    positionTypeLabels,
    getPositionListChildren,
    positionListItem,
} from './sidebar/positions.list'
import { BackButton } from '@/components/common/buttons'
import { DropdownOverlayButton } from '@/components/common/dropdown'
import { Form, FormState } from '@/components/common/forms'
import type { FormControls } from '@/components/common/forms/Form'
import { ClonePlusIcon } from '@/components/common/icons/ClonePlusIcon'
import {
    DropdownRow,
    List,
    ListRow,
    LongTextRow,
    StepperRow,
} from '@/components/common/list'
import Panel from '@/components/common/panel/Panel'
import { ProtectedPanel } from '@/components/common/panel/ProtectedPanel'
import { SidebarBody } from '@/components/common/panel/sidebar_list/SidebarBody'
import { type SidebarListFiltersProps } from '@/components/common/panel/sidebar_list/SidebarList'
import { PermissionIds } from '@/models'
import { cn, parseErrorMessage } from '@/util'
import {
    useAssignedUsers,
    usePaginatedSearch,
    useUnpaginatedSearch,
} from '@/util/hooks'
import deepEqual from 'deep-equal'
import { zUserProfile } from 'pv-contracts/data'
import { SortDirection } from 'pv-contracts/requests'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FaInfinity, FaUserEdit } from 'react-icons/fa'
import {
    FaGear,
    FaCodeMerge,
    FaFolderPlus,
    FaMinus,
    FaPenFancy,
    FaPencil,
    FaPlus,
    FaRegPenToSquare,
    FaRegTrashCan,
} from 'react-icons/fa6'
import { IoEllipsisVertical } from 'react-icons/io5'

const directionLabels: Record<DirectionChevronMode, string> = {
    merges: 'Merges only',
    all: 'All',
    none: 'Off',
}

const directionModes: DirectionChevronMode[] = ['all', 'merges', 'none']

const blankPosition: Position = {
    id: -1,
    name: '',
    coordinates: { x: 0, y: 0 },
    userIds: [],
    type: PositionTypes.POSITION,
    seats: 1,
    permissions: [],
}

const blankGroup: Position = {
    ...blankPosition,
    type: PositionTypes.POSITION_GROUP,
}

export default function Page() {
    const chartControls = useRef<ChartCanvasHandle>(null)
    const formControls = useRef<FormControls<Position>>(null)

    const [selectedLineId, setSelectedLineId] = useState<string | null>(null)
    const [placingPointLineId, setPlacingPointLineId] = useState<string | null>(
        null
    )
    const placingPoint =
        placingPointLineId !== null && placingPointLineId === selectedLineId
    const [deletingLineId, setDeletingLineId] = useState<string | null>(null)
    const [drawingBranchPointId, setDrawingBranchPointId] = useState<
        string | null
    >(null)
    const [revertOnCancel, setRevertOnCancel] = useState(false)
    useEffect(() => {
        if (!placingPoint) return
        const cancel = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setPlacingPointLineId(null)
        }
        window.addEventListener('keydown', cancel)
        return () => window.removeEventListener('keydown', cancel)
    }, [placingPoint])
    const [selectedLinePoint, setSelectedLinePoint] = useState<{
        lineId: string
        pointId: string
    } | null>(null)
    const [linePointCoordinates, setLinePointCoordinates] =
        useState<LinePointCoordinates>({})
    const reportLinePointCoordinates = useCallback(
        (coordinates: LinePointCoordinates) => {
            setLinePointCoordinates((previous) => {
                const next = { ...previous, ...coordinates }
                return deepEqual(previous, next) ? previous : next
            })
        },
        []
    )

    const [selectedPosition, setSelectedPosition] = useState<Position | null>(
        null
    )
    const [formState, setFormState] = useState<FormState<Position> | null>(null)
    const [showPositionDetails, setShowPositionDetails] = useState(false)
    const [modalHost, setModalHost] = useState<HTMLDivElement | null>(null)
    const [assignedUsers, setAssignedUsers] = useState<UserProfile[]>([])

    const [showHitboxes, setShowHitboxes] = useState(false)
    const [directionChevrons, setDirectionChevrons] =
        useState<DirectionChevronMode>('merges')

    const {
        chartBranchPoints,
        isLoading,
        loadError,
        isEditing,
        editRevision,
        deletedPositionIds,
        chartPositions,
        roleMemberIds,
        chartLines,
        linesDirty,
        linesValid,
        invalidLine,
        renderedLines,
        changedDrafts,
        discardDrafts,
        saveDrafts,
        updatePositionDraft,
        updateLineGraph,
        startEditing,
        createPosition,
        getPositionDraft,
        replacePosition,
        deletePositions,
        replaceLines,
        addLine,
        changeBranchPoint,
        changePointGroups,
        moveLinePoints,
        pasteSelection,
        movePosition,
        resizeGroups,
    } = useChartEditor({
        onSaved: (saved) => {
            setSelectedPosition(
                saved.document.positions.find(
                    ({ id }) =>
                        id ===
                        (saved.createdIds.get(selectedPosition?.id ?? 0) ??
                            selectedPosition?.id)
                ) ?? null
            )
        },
        onSaveSuccess: () => setFormState(null),
        onDiscard: (positions) => {
            setSelectedLineId(null)
            setFormState(null)
            if (selectedPosition && selectedPosition.id < 0) {
                setSelectedPosition(null)
                setShowPositionDetails(false)
            } else {
                setSelectedPosition(
                    positions.find(({ id }) => id === selectedPosition?.id) ??
                        null
                )
            }
        },
    })
    const onFormUpdate = useCallback(
        (state: FormState<Position>) => {
            setFormState(state)
            updatePositionDraft(state)
        },
        [updatePositionDraft]
    )
    const {
        query: userSearchQuery,
        search: userSearch,
        onSearch: onUserSearch,
    } = usePaginatedSearch('/users', zUserProfile, {
        search: { sort: SortDirection.ASC, limit: 25 },
    })

    const positionById = new Map(chartPositions.map((p) => [p.id, p]))

    const selectedLine = chartLines.find(({ id }) => id === selectedLineId)

    const applyLine = (line: Line, branchPoints?: BranchPoint[]) => {
        const nextBranchPoints = branchPoints ?? chartBranchPoints
        const nextLines = simplifyLines(
            chartLines.map((item) => (item.id === line.id ? line : item)),
            new Set(chartPositions.map(({ id }) => id)),
            nextBranchPoints
        )
        updateLineGraph(
            nextLines,
            usedBranchPoints(nextLines, nextBranchPoints)
        )
    }
    const changeLine = (line: Line, branchPoints?: BranchPoint[]) => {
        if (!isEditing || saveDrafts.isPending) return
        applyLine(line, branchPoints)
    }
    const removeBranchPoint = (id: string, targetPointId?: string) => {
        if (!isEditing || saveDrafts.isPending) return
        deleteBranchPointNow(id, targetPointId)
    }
    const deleteBranchPointNow = (id: string, targetPointId?: string) => {
        try {
            const result = deleteBranchPoint(
                chartLines,
                chartBranchPoints,
                id,
                new Set(chartPositions.map(({ id }) => id)),
                targetPointId
            )
            updateLineGraph(result.lines, result.branchPoints)
            if (!result.lines.some((line) => line.id === selectedLineId))
                setSelectedLineId(null)
        } catch (error) {
            console.error('Failed to remove branchpoint', error)
            alert(
                `Branchpoint could not be removed. ${parseErrorMessage(error)}`
            )
        }
    }
    const detailPosition = selectedPosition
        ? positionById.get(selectedPosition.id)
        : undefined
    const groupedChildIds = new Set(
        chartPositions
            .filter((p) => isGroupType(p.type))
            .flatMap((p) =>
                getPositionListChildren(p, positionById).map(({ id }) => id)
            )
    )

    const {
        items: positions,
        search,
        onSearch,
    } = useUnpaginatedSearch({
        items: chartPositions
            .filter((p) => !groupedChildIds.has(p.id))
            .sort((a, b) => a.name.localeCompare(b.name)),
        onFilter: (position, query) =>
            position.name
                .toLocaleLowerCase()
                .includes(query.toLocaleLowerCase()),
        onSort: (a, b) => a.name.localeCompare(b.name),
    })

    const { users: fetchedAssignedUsers, error: assignedUsersError } =
        useAssignedUsers(chartPositions)
    const knownUsers = useMemo(
        () =>
            Array.from(
                new Map(
                    [
                        ...fetchedAssignedUsers,
                        ...assignedUsers,
                        ...(userSearchQuery.data?.data ?? []),
                    ].map((user) => [user.id, user])
                ).values()
            ),
        [fetchedAssignedUsers, assignedUsers, userSearchQuery.data?.data]
    )

    const rememberAssignedUser = (user: UserProfile) => {
        setAssignedUsers((users) => [
            ...users.filter((knownUser) => knownUser.id !== user.id),
            user,
        ])
    }

    const handleSelectItem = (value: Position | null): boolean => {
        if (saveDrafts.isPending) return false
        setSelectedLineId(null)
        if (value?.id === selectedPosition?.id) return true

        setFormState(null)
        setSelectedPosition(value)
        return true
    }

    const handleCreate = (template: Position) => {
        if (saveDrafts.isPending || isLoading || loadError) return
        let coordinates: Position['coordinates']
        try {
            if (!chartControls.current)
                throw new Error('The chart is not ready to create a position.')
            coordinates = chartControls.current.getNewPositionCoordinates()
        } catch (error) {
            console.error('Failed to place a new position', error)
            alert(`Position could not be created. ${parseErrorMessage(error)}`)
            return
        }
        const position = createPosition(template, coordinates)
        setSelectedLineId(null)
        setSelectedPosition(position)
        setFormState(null)

        setShowPositionDetails(true)
    }

    const seats = (formState?.form ?? selectedPosition)?.seats
    const isGroup = isGroupType(formState?.form.type ?? selectedPosition?.type)
    const isRoleGroup =
        (formState?.form.type ?? selectedPosition?.type) ===
        PositionTypes.ROLE_GROUP

    const deletePosition = (id: number) => {
        if (saveDrafts.isPending) return
        deletePositions([id])
        if (selectedPosition?.id !== id) return
        setSelectedPosition(null)
        setFormState(null)
        setShowPositionDetails(false)
    }

    const handleDelete = () => {
        if (selectedPosition) deletePosition(selectedPosition.id)
    }

    const openDetails = (id: number) => {
        const position = positionById.get(id)
        if (position && handleSelectItem(position)) setShowPositionDetails(true)
    }

    const changeSeats = (id: number, delta: number) => {
        const position = getPositionDraft(id) ?? positionById.get(id)
        if (typeof position?.seats !== 'number') return
        const next = { ...position, seats: position.seats + delta }
        replacePosition(next)
        if (selectedPosition?.id === id) formControls.current?.update(next)
    }

    const editAction = (action: () => void) => () => {
        if (saveDrafts.isPending) return
        if (!isEditing) startEditing()
        action()
    }

    const positionTooltip = (
        id: number,
        { duplicate }: { duplicate: () => void }
    ) => {
        const position = getPositionDraft(id) ?? positionById.get(id)
        if (!position) return null
        const actions: ChartTooltipAction[] = [
            {
                key: 'duplicate',
                label: 'Duplicate',
                icon: <ClonePlusIcon size={20} />,
                onClick: editAction(duplicate),
            },
        ]
        if (!isGroupType(position.type))
            actions.push({
                key: 'assign',
                label: 'Assign Person',
                icon: <FaUserEdit size={20} />,
                onClick: editAction(() => openDetails(id)),
            })
        actions.push({
            key: 'edit',
            label: 'Edit Position',
            icon: <FaPencil size={20} />,
            onClick: editAction(() => openDetails(id)),
        })
        if (!isGroupType(position.type) && typeof position.seats === 'number')
            actions.push(
                {
                    key: 'add-seat',
                    label: 'Add Seat',
                    icon: <FaPlus size={20} />,
                    onClick: editAction(() => changeSeats(id, 1)),
                },
                {
                    key: 'remove-seat',
                    label: 'Remove Seat',
                    icon: <FaMinus size={20} />,
                    onClick: editAction(() => changeSeats(id, -1)),
                    disabled:
                        position.seats <= Math.max(1, position.userIds.length),
                }
            )
        return (
            <ChartTooltip
                id={String(id)}
                actions={actions}
                onDelete={editAction(() => deletePosition(id))}
            />
        )
    }

    const addLinePoint = (line: Line) => {
        try {
            if (!chartControls.current)
                throw new Error('The chart is not ready.')
            const coordinates =
                chartControls.current.getNewLinePointCoordinates(line.id)
            applyLine(
                insertLinePoint(
                    line,
                    line.points.length - 2,
                    coordinates,
                    chartControls.current.groupAt(coordinates)
                )
            )
        } catch (error) {
            console.error('Failed to add line point', error)
            alert(`Point could not be added. ${parseErrorMessage(error)}`)
        }
    }

    const deleteLine = (line: Line) => {
        replaceLines(
            deleteBranch(
                chartLines,
                line.id,
                new Set(chartPositions.map(({ id }) => id)),
                chartBranchPoints
            )
        )
        setSelectedLineId(null)
    }

    const remainingLineIds =
        deletingLineId &&
        new Set(
            pruneDetachedLines(
                chartLines.filter(({ id }) => id !== deletingLineId),
                new Set(chartPositions.map(({ id }) => id))
            ).map(({ id }) => id)
        )
    const deletingLineIds = remainingLineIds
        ? new Set(
              chartLines.flatMap(({ id }) =>
                  remainingLineIds.has(id) ? [] : [id]
              )
          )
        : undefined

    const lineTooltip = (lineId: string, at: FlowAnchor) => {
        const line = chartLines.find(({ id }) => id === lineId)
        if (!line) return null
        return (
            <ChartTooltip
                id={`line:${lineId}`}
                at={at}
                actions={[
                    {
                        key: 'add-point',
                        label: 'Add Point',
                        icon: <FaPlus size={20} />,
                        selected: placingPoint,
                        onClick: editAction(() =>
                            setPlacingPointLineId(placingPoint ? null : lineId)
                        ),
                    },
                ]}
                onDelete={editAction(() => deleteLine(line))}
                onConfirmingChange={(confirming) =>
                    setDeletingLineId(confirming ? lineId : null)
                }
            />
        )
    }

    const pointTooltip = (lineId: string, pointId: string, at: FlowAnchor) => {
        const line = chartLines.find(({ id }) => id === lineId)
        const point = line?.points.find(({ id }) => id === pointId)
        if (!line || !point || point.kind === 'anchorpoint') return null
        if (drawingBranchPointId === pointId) return null
        const toBranchpoint = point.kind === 'waypoint'
        const convert = () => {
            const result = convertLinePoint(
                line,
                pointId,
                'branchpoint',
                chartBranchPoints
            )
            applyLine(result.line, result.branchPoints)
        }
        return (
            <ChartTooltip
                id={`point:${pointId}`}
                at={at}
                actions={[
                    {
                        key: 'branch',
                        label: 'Draw Branch',
                        icon: <FaCodeMerge size={20} />,
                        onClick: editAction(() => {
                            if (toBranchpoint) convert()
                            setDrawingBranchPointId(pointId)
                            setRevertOnCancel(toBranchpoint)
                        }),
                    },
                ]}
                onDelete={editAction(() => {
                    setSelectedLinePoint(null)
                    if (point.kind === 'branchpoint')
                        deleteBranchPointNow(pointId)
                    else
                        applyLine({
                            ...line,
                            points: line.points.filter(
                                ({ id }) => id !== pointId
                            ),
                        })
                })}
            />
        )
    }

    const closeDetails = () => {
        setShowPositionDetails(false)
        setSelectedLineId(null)
    }

    const [canvasSelection, setCanvasSelection] = useState<ChartSelection>({
        positionIds: [],
        lineIds: [],
        pointIds: [],
    })
    const multiSelected =
        canvasSelection.positionIds.length +
            canvasSelection.lineIds.length +
            canvasSelection.pointIds.length >
        1
    const clearMultiSelection = () => {
        chartControls.current?.clearSelection()
        handleSelectItem(null)
        setSelectedLinePoint(null)
        closeDetails()
    }
    const replaceSelectedPositions = (positions: Position[]) => {
        if (!isEditing || saveDrafts.isPending) return
        for (const position of positions) {
            replacePosition(position)
            if (selectedPosition?.id === position.id)
                formControls.current?.update(position)
        }
    }

    const busy = saveDrafts.isPending || isLoading || !!loadError
    const toolbarActions: ChartToolbarAction[] = [
        {
            key: 'create-position',
            label: 'Create Position',
            icon: <FaRegPenToSquare size={20} />,
            onClick: () => handleCreate(blankPosition),
            disabled: busy,
        },
        {
            key: 'create-group',
            label: 'Create Group',
            icon: <FaFolderPlus size={20} />,
            onClick: () => handleCreate(blankGroup),
            disabled: busy,
            dividerAfter: true,
        },
        {
            key: 'duplicate',
            label: 'Duplicate',
            icon: <ClonePlusIcon size={20} />,
            onClick: editAction(() =>
                chartControls.current?.duplicateSelection()
            ),
            disabled: busy || !selectedPosition,
        },
        {
            key: 'edit-title',
            label: 'Edit Title',
            icon: <FaPenFancy size={20} />,
            onClick: editAction(() => {
                if (selectedPosition) openDetails(selectedPosition.id)
            }),
            disabled: busy || !selectedPosition,
        },
        {
            key: 'assign-person',
            label: 'Assign Person',
            icon: <FaUserEdit size={20} />,
            onClick: editAction(() => {
                if (selectedPosition) openDetails(selectedPosition.id)
            }),
            disabled:
                busy || !selectedPosition || isGroupType(selectedPosition.type),
        },
        {
            key: 'delete',
            label: 'Delete',
            icon: <FaRegTrashCan size={20} />,
            onClick: editAction(() => {
                if (selectedLine) deleteLine(selectedLine)
                else handleDelete()
            }),
            disabled: busy || (!selectedPosition && !selectedLine),
            dividerAfter: true,
        },
        {
            key: 'settings',
            label: 'Chart settings',
            icon: <FaGear size={20} />,
            menu: (
                <div className={styles.filterMenu}>
                    <DropdownOverlayButton
                        icon={<FaGear />}
                        checked={showHitboxes}
                        onCheckedChange={setShowHitboxes}
                    >
                        Hitboxes
                    </DropdownOverlayButton>
                    <DropdownOverlayButton
                        icon={<FaGear />}
                        menu={({ closeMenu }) => (
                            <div className={styles.filterMenu}>
                                {directionModes.map((mode) => (
                                    <DropdownOverlayButton
                                        key={mode}
                                        checked={mode === directionChevrons}
                                        onCheckedChange={() => {
                                            setDirectionChevrons(mode)
                                            closeMenu()
                                        }}
                                    >
                                        {directionLabels[mode]}
                                    </DropdownOverlayButton>
                                ))}
                            </div>
                        )}
                    >
                        Direction lines
                    </DropdownOverlayButton>
                </div>
            ),
        },
    ]

    const sidebarLevel = multiSelected
        ? 1
        : selectedLine
          ? selectedLinePoint?.lineId === selectedLine.id
              ? 2
              : 1
          : showPositionDetails
            ? 1
            : 0
    const [sidebarNav, setSidebarNav] = useState<{
        level: number
        direction?: 'forward' | 'back'
    }>({ level: sidebarLevel })
    if (sidebarNav.level !== sidebarLevel)
        setSidebarNav({
            level: sidebarLevel,
            direction: sidebarLevel > sidebarNav.level ? 'forward' : 'back',
        })

    const sidebarFilters: SidebarListFiltersProps = {
        search,
        onSearch,
        showSort: true,
        showLimit: false,
    }

    return (
        <ProtectedPanel
            label="Chart"
            requiredPermissions={[PermissionIds.VIEW_POSITIONS_PANEL]}
        >
            <ChartModalHostContext.Provider value={modalHost}>
                <Panel
                    includeHeader
                    includeSidebar
                    largeTitle={
                        !showPositionDetails && !selectedLine && !multiSelected
                    }
                    hideSidebarHeaderLabel={
                        showPositionDetails || !!selectedLine || multiSelected
                    }
                    prominentHeaderLeft={
                        multiSelected ? (
                            <BackButton
                                label="Back To Positions"
                                className={styles.headerBackButton}
                                onClick={clearMultiSelection}
                            />
                        ) : selectedLine &&
                          selectedLinePoint?.lineId === selectedLine.id ? (
                            <BackButton
                                label="Back to line"
                                className={styles.headerBackButton}
                                onClick={() => setSelectedLinePoint(null)}
                            />
                        ) : showPositionDetails || selectedLine ? (
                            <BackButton
                                label="Back To Positions"
                                className={styles.headerBackButton}
                                onClick={closeDetails}
                            />
                        ) : undefined
                    }
                    sidebarWidth="21.5rem"
                    sidebarClassName={styles.sidebarBg}
                    label="Positions"
                    headerLead={false}
                    headerLeft={false}
                    headerRight={
                        <ChartToolbar
                            actions={toolbarActions}
                            className={styles.headerToolbar}
                        />
                    }
                    showScrollbar={false}
                    sidebarList={
                        showPositionDetails || selectedLine || multiSelected
                            ? undefined
                            : {
                                  search: { search, onSearch },
                                  filters: sidebarFilters,
                              }
                    }
                    prominentHeaderButton={{
                        icon: <IoEllipsisVertical size={20} />,
                        label: 'More options',
                        menu: ({ close }) => (
                            <>
                                <DropdownOverlayButton
                                    icon={<FaRegPenToSquare size={16} />}
                                    disabled={busy}
                                    onClick={() => {
                                        handleCreate(blankPosition)
                                        close()
                                    }}
                                >
                                    Create Position
                                </DropdownOverlayButton>
                                <DropdownOverlayButton
                                    icon={<FaFolderPlus size={16} />}
                                    disabled={busy}
                                    onClick={() => {
                                        handleCreate(blankGroup)
                                        close()
                                    }}
                                >
                                    Create Group
                                </DropdownOverlayButton>
                            </>
                        ),
                    }}
                    sidebarBody={
                        <>
                            {invalidLine &&
                                invalidLine.id !== selectedLineId && (
                                    <p role="alert">
                                        Line {invalidLine.id}:{' '}
                                        {lineError(invalidLine)}
                                    </p>
                                )}
                            <div
                                className={styles.sidebarView}
                                data-nav-direction={sidebarNav.direction}
                                hidden={
                                    showPositionDetails ||
                                    !!selectedLine ||
                                    multiSelected
                                }
                            >
                                <div className={styles.filterTagsWrapper}>
                                    <SidebarFilterTags
                                        positions={chartPositions}
                                    />
                                </div>
                                <SidebarBody<Position>
                                    items={positions}
                                    isLoading={isLoading}
                                    error={loadError}
                                    selectedKey={selectedPosition?.id}
                                    renderItem={(position) =>
                                        positionListItem(
                                            position,
                                            positionById,
                                            (event) => {
                                                event.preventDefault()
                                                const selected =
                                                    handleSelectItem(position)
                                                if (selected) {
                                                    setShowPositionDetails(true)
                                                }
                                            }
                                        )
                                    }
                                />
                            </div>
                            {multiSelected && (
                                <div
                                    className={cn(
                                        styles.sidebarDetail,
                                        styles.sidebarView
                                    )}
                                    data-nav-direction={sidebarNav.direction}
                                >
                                    <MultiSelectionDetails
                                        selection={canvasSelection}
                                        positions={chartPositions}
                                        lines={chartLines}
                                        branchPoints={chartBranchPoints}
                                        editing={isEditing}
                                        disabled={saveDrafts.isPending}
                                        onReplacePositions={
                                            replaceSelectedPositions
                                        }
                                        onChangePointGroups={changePointGroups}
                                    />
                                </div>
                            )}
                            {selectedLine && !multiSelected && (
                                <div
                                    key={`${selectedLine.id}:${sidebarLevel}`}
                                    className={styles.sidebarView}
                                    data-nav-direction={sidebarNav.direction}
                                >
                                    <LineDetails
                                        key={selectedLine.id}
                                        selectedPointId={
                                            selectedLinePoint?.lineId ===
                                            selectedLine.id
                                                ? selectedLinePoint.pointId
                                                : null
                                        }
                                        onSelectPoint={(pointId) =>
                                            setSelectedLinePoint(
                                                pointId
                                                    ? {
                                                          lineId: selectedLine.id,
                                                          pointId,
                                                      }
                                                    : null
                                            )
                                        }
                                        lines={chartLines}
                                        positions={chartPositions}
                                        branchPoints={chartBranchPoints}
                                        usedBranchPoints={
                                            new Set(
                                                chartLines.flatMap((line) =>
                                                    line.points.flatMap(
                                                        (point) =>
                                                            point.kind ===
                                                                'branchpoint' &&
                                                            point ===
                                                                line.points[0]
                                                                ? [point.id]
                                                                : []
                                                    )
                                                )
                                            )
                                        }
                                        pointCoordinates={linePointCoordinates}
                                        line={selectedLine}
                                        editing={isEditing}
                                        disabled={saveDrafts.isPending}
                                        onChange={changeLine}
                                        onChangePointGroup={(
                                            pointId,
                                            parentGroupId
                                        ) =>
                                            changePointGroups({
                                                [pointId]: parentGroupId,
                                            })
                                        }
                                        onDeleteBranchPoint={removeBranchPoint}
                                        onAddPoint={() => {
                                            if (
                                                !isEditing ||
                                                saveDrafts.isPending
                                            )
                                                return
                                            addLinePoint(selectedLine)
                                        }}
                                        onDelete={() => {
                                            if (
                                                !isEditing ||
                                                saveDrafts.isPending
                                            )
                                                return
                                            deleteLine(selectedLine)
                                        }}
                                    />
                                </div>
                            )}
                            <div
                                className={cn(
                                    styles.sidebarDetail,
                                    styles.sidebarView
                                )}
                                data-nav-direction={sidebarNav.direction}
                                hidden={!showPositionDetails || multiSelected}
                            >
                                <Form<Position>
                                    controlsRef={formControls}
                                    key={`${selectedPosition?.id}:${isEditing}:${editRevision}`}
                                    initialSession={
                                        isEditing && selectedPosition
                                            ? {
                                                  form:
                                                      getPositionDraft(
                                                          selectedPosition.id
                                                      ) ?? selectedPosition,
                                                  mode:
                                                      selectedPosition.id < 0
                                                          ? 'create'
                                                          : 'edit',
                                              }
                                            : undefined
                                    }
                                    className={styles.positionForm}
                                    form={selectedPosition}
                                    title={
                                        formState?.mode == 'create'
                                            ? isGroup
                                                ? 'New Group'
                                                : 'New Position'
                                            : (selectedPosition?.name ??
                                              'Position')
                                    }
                                    saving={saveDrafts.isPending}
                                    onUpdate={onFormUpdate}
                                    onSave={() => {
                                        saveDrafts.mutate()
                                        return false
                                    }}
                                    onCancel={() => {
                                        discardDrafts()
                                    }}
                                    showCreateButton={false}
                                    onDelete={handleDelete}
                                    deleteInEditMode
                                    hideEditButton
                                    hideSaveDiscard
                                >
                                    <List
                                        title={isGroup ? 'Group' : 'Position'}
                                    >
                                        <LongTextRow
                                            label="Name"
                                            field="name"
                                            indicator="required"
                                            placeholder={
                                                isGroup
                                                    ? 'New Group'
                                                    : 'New Position'
                                            }
                                            rows={1}
                                        />
                                        {isGroup && (
                                            <DropdownRow
                                                label="Type"
                                                field="type"
                                                options={groupTypeOptions}
                                            />
                                        )}
                                        {!isGroup && (
                                            <StepperRow
                                                label="Seats"
                                                field="seats"
                                                min={0}
                                                nullLabel="Uncapped"
                                                nullIcon={
                                                    <FaInfinity aria-hidden="true" />
                                                }
                                                setter={(
                                                    form: Position,
                                                    value
                                                ) => ({
                                                    ...form,
                                                    seats:
                                                        value === 0
                                                            ? null
                                                            : (value ?? null),
                                                })}
                                            />
                                        )}
                                        {detailPosition && (
                                            <GroupMembershipField
                                                positions={chartPositions}
                                                position={detailPosition}
                                            />
                                        )}
                                        {!isRoleGroup && (
                                            <DropdownRow
                                                label="Role"
                                                getter={(form: Position) =>
                                                    form.roleGroupId ?? ''
                                                }
                                                setter={(
                                                    form: Position,
                                                    value
                                                ) => ({
                                                    ...form,
                                                    roleGroupId:
                                                        value === ''
                                                            ? undefined
                                                            : Number(value),
                                                })}
                                                options={[
                                                    {
                                                        value: '',
                                                        label: 'None',
                                                    },
                                                    ...chartPositions
                                                        .filter(
                                                            ({ type }) =>
                                                                type ===
                                                                PositionTypes.ROLE_GROUP
                                                        )
                                                        .map(
                                                            ({ id, name }) => ({
                                                                value: id,
                                                                label: name,
                                                            })
                                                        ),
                                                ]}
                                            />
                                        )}
                                    </List>
                                    {(formState?.mode === 'create' ||
                                        selectedPosition) &&
                                        !isGroup &&
                                        (seats == null || seats > 0) && (
                                            <OccupantsField
                                                label="People"
                                                field="userIds"
                                                allUsers={knownUsers}
                                                onAssignUser={
                                                    rememberAssignedUser
                                                }
                                                userSearchQuery={
                                                    userSearchQuery
                                                }
                                                userSearch={userSearch}
                                                onUserSearch={onUserSearch}
                                                editing={
                                                    formState?.mode ===
                                                        'edit' ||
                                                    formState?.mode === 'create'
                                                }
                                            />
                                        )}
                                    {detailPosition && (
                                        <div>
                                            <SubordinatesField
                                                key={detailPosition.id}
                                                position={detailPosition}
                                                positions={chartPositions}
                                                lines={chartLines}
                                                editing={isEditing}
                                                disabled={saveDrafts.isPending}
                                                onAdd={(id) => {
                                                    if (
                                                        !isEditing ||
                                                        saveDrafts.isPending
                                                    )
                                                        return
                                                    if (
                                                        isGroupType(
                                                            detailPosition.type
                                                        )
                                                    ) {
                                                        const member =
                                                            positionById.get(id)
                                                        if (!member) return
                                                        const form =
                                                            reparentPosition(
                                                                chartPositions,
                                                                member,
                                                                detailPosition.id
                                                            )
                                                        replacePosition(form)
                                                    } else {
                                                        addLine(
                                                            createLine(
                                                                {
                                                                    positionId:
                                                                        detailPosition.id,
                                                                    handle: 'bottom',
                                                                },
                                                                {
                                                                    positionId:
                                                                        id,
                                                                    handle: 'top',
                                                                }
                                                            )
                                                        )
                                                    }
                                                }}
                                                onRemove={(id) => {
                                                    if (
                                                        !isEditing ||
                                                        saveDrafts.isPending
                                                    )
                                                        return
                                                    if (
                                                        isGroupType(
                                                            detailPosition.type
                                                        )
                                                    ) {
                                                        const member =
                                                            positionById.get(id)
                                                        if (!member) return
                                                        const form =
                                                            reparentPosition(
                                                                chartPositions,
                                                                member,
                                                                undefined
                                                            )
                                                        replacePosition(form)
                                                    } else {
                                                        const removed = new Set(
                                                            chartLines.flatMap(
                                                                (line) => {
                                                                    const {
                                                                        target,
                                                                    } =
                                                                        lineEndpoints(
                                                                            line
                                                                        )
                                                                    return target.kind ===
                                                                        'anchorpoint' &&
                                                                        target.positionId ===
                                                                            id
                                                                        ? exclusiveSourceLines(
                                                                              line,
                                                                              chartLines,
                                                                              detailPosition.id
                                                                          )
                                                                        : []
                                                                }
                                                            )
                                                        )
                                                        replaceLines(
                                                            chartLines.filter(
                                                                (line) =>
                                                                    !removed.has(
                                                                        line.id
                                                                    )
                                                            )
                                                        )
                                                    }
                                                }}
                                            />
                                        </div>
                                    )}
                                    {(formState?.mode === 'create' ||
                                        selectedPosition) &&
                                        !isGroup && <PermissionsField />}
                                </Form>
                                {detailPosition && !isGroup && (
                                    <PositionLinesField
                                        position={detailPosition}
                                        positions={chartPositions}
                                        lines={chartLines}
                                        onSelectLine={(id) => {
                                            if (saveDrafts.isPending) return
                                            setSelectedLinePoint(null)
                                            setSelectedLineId(id)
                                            setSelectedPosition(null)
                                            setFormState(null)
                                            setShowPositionDetails(false)
                                        }}
                                    />
                                )}
                                {detailPosition && (
                                    <List
                                        title="Data model"
                                        disclaimer="Cool text that I want to display here. That I need to actually make a component."
                                    >
                                        {Object.entries({
                                            ID: detailPosition.id,
                                            Name: detailPosition.name,
                                            Type: `${positionTypeLabels[detailPosition.type]} (${detailPosition.type})`,
                                            X: detailPosition.coordinates
                                                ? Math.round(
                                                      detailPosition.coordinates
                                                          .x
                                                  )
                                                : '0 (canvas origin)',
                                            Y: detailPosition.coordinates
                                                ? Math.round(
                                                      detailPosition.coordinates
                                                          .y
                                                  )
                                                : '0 (canvas origin)',
                                            Seats:
                                                detailPosition.seats ?? 'null',
                                            'User IDs':
                                                detailPosition.userIds.join(
                                                    ', '
                                                ) || 'None',
                                            Permissions:
                                                detailPosition.permissions
                                                    .map(
                                                        ({ id, name }) =>
                                                            `${name} (${id})`
                                                    )
                                                    .join(', ') || 'None',
                                            'Parent group':
                                                detailPosition.parentGroupId ??
                                                'None',
                                            'Line IDs':
                                                chartLines
                                                    .filter((line) =>
                                                        line.points.some(
                                                            (point) =>
                                                                point.kind ===
                                                                    'anchorpoint' &&
                                                                point.positionId ===
                                                                    detailPosition.id
                                                        )
                                                    )
                                                    .map(({ id }) => id)
                                                    .join(', ') || 'None',
                                        }).map(([label, value]) => (
                                            <ListRow
                                                key={label}
                                                label={label}
                                                value={value}
                                            />
                                        ))}
                                    </List>
                                )}
                            </div>
                        </>
                    }
                >
                    <ChartCanvas
                        onMoveLinePoints={moveLinePoints}
                        onPasteSelection={pasteSelection}
                        onCutSelection={(ids) => {
                            deletePositions(ids)
                            setSelectedPosition(null)
                            setSelectedLineId(null)
                            setSelectedLinePoint(null)
                            setFormState(null)
                            setShowPositionDetails(false)
                        }}
                        showHitboxes={showHitboxes}
                        directionChevrons={directionChevrons}
                        pointCoordinates={linePointCoordinates}
                        onRemovePoint={(lineId, pointId, targetPointId) => {
                            if (!isEditing || saveDrafts.isPending) return
                            const line = chartLines.find(
                                ({ id }) => id === lineId
                            )
                            const point = line?.points.find(
                                ({ id }) => id === pointId
                            )
                            if (!line || !point || point.kind === 'anchorpoint')
                                throw new Error(
                                    'The dragged point is not removable.'
                                )
                            if (point.kind === 'branchpoint')
                                removeBranchPoint(pointId, targetPointId)
                            else
                                changeLine({
                                    ...line,
                                    points: line.points.filter(
                                        ({ id }) => id !== pointId
                                    ),
                                })
                        }}
                        branchPoints={chartBranchPoints}
                        onChangeBranchPoint={(point) => {
                            if (!isEditing || saveDrafts.isPending) return
                            changeBranchPoint(point)
                        }}
                        onBranch={(lineId, pointId, targetId, handle) => {
                            if (!isEditing || saveDrafts.isPending) return
                            const parent = chartLines.find(
                                ({ id }) => id === lineId
                            )
                            if (
                                !parent?.points.some(
                                    (point) =>
                                        point.id === pointId &&
                                        point.kind === 'branchpoint'
                                ) ||
                                !chartPositions.some(
                                    ({ id }) => id === targetId
                                )
                            ) {
                                console.error(
                                    'Cannot create child line: missing branchpoint or target.'
                                )
                                alert(
                                    'The branchpoint or target node is no longer available.'
                                )
                                return
                            }
                            const result = splitBranch(
                                chartLines,
                                lineId,
                                pointId,
                                {
                                    positionId: targetId,
                                    handle,
                                }
                            )
                            replaceLines(result.lines)
                            setSelectedLineId(result.child.id)
                        }}
                        onMergeBranch={(lineId, pointId, targetPointId) => {
                            if (!isEditing || saveDrafts.isPending) return
                            try {
                                const result = mergeBranch(
                                    chartLines,
                                    lineId,
                                    pointId,
                                    targetPointId
                                )
                                replaceLines(result.lines)
                                setSelectedLineId(result.child.id)
                            } catch (error) {
                                console.error('Failed to connect branch', error)
                                alert(
                                    `The branch could not be connected. ${parseErrorMessage(error)}`
                                )
                            }
                        }}
                        onPointCoordinates={reportLinePointCoordinates}
                        controlsRef={chartControls}
                        editControls={{
                            isEditing,
                            isDirty:
                                (changedDrafts.length > 0 ||
                                    [...deletedPositionIds].some(
                                        (id) => id > 0
                                    ) ||
                                    linesDirty) &&
                                changedDrafts.every(
                                    ({ invalid }) => !invalid
                                ) &&
                                linesValid,
                            disabled:
                                saveDrafts.isPending ||
                                isLoading ||
                                !!loadError,
                            onEdit: () => {
                                if (
                                    saveDrafts.isPending ||
                                    isLoading ||
                                    loadError
                                )
                                    return
                                startEditing()
                                if (selectedPosition)
                                    setShowPositionDetails(true)
                            },
                            onSave: () => saveDrafts.mutate(),
                            onDiscard: discardDrafts,
                        }}
                        positions={chartPositions}
                        lines={renderedLines}
                        onChangeLine={changeLine}
                        selectedLineId={selectedLineId ?? undefined}
                        selectedPointId={selectedLinePoint?.pointId}
                        onSelectLine={(id) => {
                            if (saveDrafts.isPending) return
                            setSelectedLinePoint(null)
                            setSelectedLineId(id)
                            if (id) {
                                setSelectedPosition(null)
                                setFormState(null)
                                setShowPositionDetails(false)
                            }
                        }}
                        onSelectPoint={(lineId, pointId) => {
                            if (saveDrafts.isPending) return
                            setSelectedLineId(lineId)
                            setSelectedLinePoint({ lineId, pointId })
                            setSelectedPosition(null)
                            setFormState(null)
                            setShowPositionDetails(false)
                        }}
                        onConnectPositions={(sourceId, targetId, handles) => {
                            if (
                                !isEditing ||
                                saveDrafts.isPending ||
                                !canConnectPositions(
                                    chartPositions,
                                    sourceId,
                                    targetId
                                )
                            )
                                return
                            const line = createLine(
                                {
                                    positionId: sourceId,
                                    handle: handles?.sourceHandle ?? 'bottom',
                                },
                                {
                                    positionId: targetId,
                                    handle: handles?.targetHandle ?? 'top',
                                }
                            )
                            addLine(line)
                            setSelectedLineId(line.id)
                            setSelectedPosition(null)
                            setFormState(null)
                            setShowPositionDetails(false)
                        }}
                        onGroupBoundsChange={resizeGroups}
                        onCoordinatesChange={movePosition}
                        onPointGroupsChange={changePointGroups}
                        onRegroup={(id, parentGroupId, coordinates) => {
                            if (!isEditing || saveDrafts.isPending) return
                            const position =
                                getPositionDraft(id) ?? positionById.get(id)
                            if (!position) return
                            const next = {
                                ...position,
                                parentGroupId,
                                coordinates,
                            }
                            replacePosition(next)
                            if (selectedPosition?.id === id)
                                formControls.current?.update(next)
                        }}
                        users={knownUsers}
                        renderTooltip={positionTooltip}
                        renderLineTooltip={lineTooltip}
                        deletingLineIds={deletingLineIds}
                        roleMemberIds={roleMemberIds}
                        onSelectionChange={setCanvasSelection}
                        renderPointTooltip={pointTooltip}
                        drawingBranchPointId={drawingBranchPointId}
                        onBranchDrawn={(completed) => {
                            const line = chartLines.find(({ points }) =>
                                points.some(
                                    ({ id, kind }) =>
                                        id === drawingBranchPointId &&
                                        kind === 'branchpoint'
                                )
                            )
                            if (
                                !completed &&
                                revertOnCancel &&
                                line &&
                                drawingBranchPointId
                            ) {
                                const result = convertLinePoint(
                                    line,
                                    drawingBranchPointId,
                                    'waypoint',
                                    chartBranchPoints
                                )
                                applyLine(result.line, result.branchPoints)
                            }
                            setDrawingBranchPointId(null)
                            setRevertOnCancel(false)
                        }}
                        placingPointLineId={
                            placingPoint ? selectedLineId : null
                        }
                        onPointPlaced={() => setPlacingPointLineId(null)}
                        selectedPositionId={selectedPosition?.id}
                        onSelectPosition={(position) => {
                            if (handleSelectItem(position))
                                setShowPositionDetails(position !== null)
                        }}
                        isLoading={isLoading}
                        error={
                            loadError?.message ??
                            (assignedUsersError
                                ? `Assigned members could not be loaded. ${parseErrorMessage(assignedUsersError)}`
                                : null)
                        }
                    />
                    <div ref={setModalHost} className={styles.modalHost} />
                </Panel>
            </ChartModalHostContext.Provider>
        </ProtectedPanel>
    )
}
