'use client'

import styles from './page.module.css'
import {
    getUserDisplayName,
    positionTypeLabels,
    positionTypeOptions,
    relationshipTypeLabels,
    relationshipTypeOptions,
} from './positions.utils'
import { MobileSidebarBackButton } from '@/app/volunteer_dashboard/layout/MobileSidebarBackButton'
import { SearchModal } from '@/app/volunteer_dashboard/layout/SearchModal'
import { Form, FormControls, FormState } from '@/components/common/forms'
import {
    FormFieldProps,
    useConfigure,
} from '@/components/common/forms/FormField'
import {
    AddListButton,
    AddListEmptyRow,
    AddListItem,
    DropdownRow,
    List,
    StepperRow,
    TextRow,
    ToggleRow,
} from '@/components/common/list'
import Panel from '@/components/common/panel/Panel'
import { ProtectedPanel } from '@/components/common/panel/ProtectedPanel'
import { SidebarBody } from '@/components/common/panel/sidebar_list/SidebarBody'
import { type SidebarListFiltersProps } from '@/components/common/panel/sidebar_list/SidebarList'
import { PermissionIds } from '@/models'
import { usePositionQueries } from '@/queries'
import { parseErrorMessage } from '@/util'
import {
    useOptimisticDelete,
    useOptimisticUpdate,
    usePaginatedSearch,
    useUnpaginatedSearch,
} from '@/util/hooks'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import {
    Position,
    PositionTypes,
    Relationship,
    RelationshipTypes,
    UserProfile,
    zPermission,
    zUserProfile,
} from 'pv-contracts/data'
import { SearchRequest, SortDirection } from 'pv-contracts/requests'
import {
    PaginatedResponse,
    PositionHierarchyResponse,
} from 'pv-contracts/responses'
import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react'
import { FaInfinity, FaSitemap } from 'react-icons/fa'
import { FaRegPenToSquare } from 'react-icons/fa6'

const blankPosition: Position = {
    id: -1,
    name: '',
    childRelationships: [],
    userIds: [],
    type: PositionTypes.POSITION,
    seats: 1,
    permissions: [],
}

export default function Page() {
    const queryClient = useQueryClient()
    const positionQueries = usePositionQueries()

    const [selectedPosition, setSelectedPosition] = useState<Position | null>(
        null
    )
    const [formState, setFormState] = useState<FormState<Position> | null>(null)
    const [sidebarMobileVisible, setSidebarMobileVisible] = useState(true)

    const positionHierarchy = useQuery({
        queryKey: ['positionHierarchy'],
        queryFn: positionQueries.getPositionHierarchy,
        enabled: positionQueries.ready,
    })

    const navPositionId = Number(useSearchParams().get('positionId')) || null
    const appliedNavPositionId = useRef<number | null>(null)

    useEffect(() => {
        if (!navPositionId || appliedNavPositionId.current === navPositionId)
            return
        const position = positionHierarchy.data?.positions.find(
            (p) => p.id === navPositionId
        )
        if (!position) return
        appliedNavPositionId.current = navPositionId
        setSelectedPosition(position)
        setSidebarMobileVisible(false)
    }, [navPositionId, positionHierarchy.data])

    const {
        query: userSearchQuery,
        search: userSearch,
        onSearch: onUserSearch,
    } = usePaginatedSearch('/users', zUserProfile, {
        search: { sort: SortDirection.ASC },
    })

    const allPositions = positionHierarchy.data?.positions ?? []

    const positionById = new Map(allPositions.map((p) => [p.id, p]))

    const groupedChildIds = new Set(
        allPositions
            .filter((p) => p.type !== PositionTypes.POSITION)
            .flatMap((p) => p.childRelationships.map((rel) => rel.id))
    )

    const {
        items: positions,
        search,
        onSearch,
    } = useUnpaginatedSearch({
        items: allPositions.filter((p) => !groupedChildIds.has(p.id)),
        initialSearch: { sort: SortDirection.ASC },
        onFilter: (position, query) =>
            position.name
                .toLocaleLowerCase()
                .includes(query.toLocaleLowerCase()),
        onSort: (a, b) => a.name.localeCompare(b.name),
    })

    const pageUserMap = new Map(
        [
            ...(positionHierarchy.data?.users ?? []),
            ...(userSearchQuery.data?.data ?? []),
        ].map((u) => [u.id, u])
    )

    const handleSelectItem = (value: Position): boolean => {
        if (value.id === selectedPosition?.id) return true

        if (formState?.dirty) {
            const proceed = confirm(
                'You have unsaved changes! Selecting a new list element will discard them.'
            )
            if (!proceed) return false
        }

        setSelectedPosition(value)
        return true
    }

    const updatePositionInHierarchyCache = (
        id: number,
        value: Position | null,
        index?: number
    ) => {
        queryClient.setQueryData(
            ['positionHierarchy'],
            (res: PositionHierarchyResponse) => {
                const positions = [...res.positions]
                const currIndex = positions.findIndex((p) => p.id == id)
                const newIndex =
                    index ?? (currIndex < 0 ? positions.length : currIndex)

                if (currIndex >= 0) positions.splice(currIndex, 1)
                if (value) positions.splice(newIndex, 0, value)
                return { ...res, positions }
            }
        )
    }

    const createMutation = useOptimisticUpdate<Position>({
        mutationFn: ({ newValue }) =>
            positionQueries.createPosition({
                name: newValue.name,
                parentRelationships: [],
                positionType: newValue.type,
                seats: newValue.seats,
                permission: newValue.permissions,
            }),
        onChange: (value) => {
            setSelectedPosition(value)
            updatePositionInHierarchyCache(blankPosition.id, value)
        },
    })

    const updateMutation = useOptimisticUpdate<Position>({
        mutationFn: ({ newValue }) =>
            positionQueries.updatePosition(newValue.id, {
                name: newValue.name,
                childRelationships: newValue.childRelationships,
                userIds: newValue.userIds,
                positionType: newValue.type,
                seats: newValue.seats,
                permissions: newValue.permissions,
            }),
        onChange: (value) => {
            setSelectedPosition(value)
            updatePositionInHierarchyCache(value.id, value)
        },
    })

    const deleteMutation = useOptimisticDelete<Position, { index: number }>({
        mutationFn: ({ currentValue }) =>
            positionQueries.deletePosition(currentValue.id),
        onChange: (value, { currentValue, params: { index } }) => {
            setSelectedPosition(value ?? null)
            updatePositionInHierarchyCache(
                currentValue.id,
                value ?? null,
                index
            )
        },
    })

    const handleCreate = () => blankPosition

    const seats = (formState?.form ?? selectedPosition)?.seats

    const handleSave = (newPosition: Position) => {
        if (formState?.mode === 'create') {
            createMutation.mutate({
                currentValue: blankPosition,
                newValue: newPosition,
            })
        } else if (selectedPosition != null) {
            updateMutation.mutate({
                currentValue: selectedPosition,
                newValue: newPosition,
            })
        }
    }

    const handleDelete = () => {
        if (!selectedPosition) return

        const index =
            positionHierarchy.data?.positions?.findIndex(
                (p) => p.id == selectedPosition.id
            ) ?? -1
        if (index < 0) return

        deleteMutation.mutate({
            currentValue: selectedPosition,
            newValue: undefined,
            params: { index },
        })
    }

    const sidebarFilters: SidebarListFiltersProps = {
        search,
        onSearch,
        showSort: true,
        showLimit: false,
    }

    const formControls = useRef<FormControls>(null)

    const isSaving: boolean =
        createMutation.isPending ||
        updateMutation.isPending ||
        deleteMutation.isPending

    const renderWholePage = () => (
        <ProtectedPanel
            label="Positions"
            requiredPermissions={[PermissionIds.VIEW_POSITIONS_PANEL]}
        >
            <Panel
                includeSidebar
                largeTitle
                sidebarWidth="24rem"
                sidebarClassName={styles.sidebarBg}
                sidebarMobileVisible={sidebarMobileVisible}
                label="Positions"
                showScrollbar={false}
                emptyDetail={{
                    selected:
                        selectedPosition != null ||
                        formState?.mode === 'create',
                    icon: FaSitemap,
                    title: 'No position selected',
                    hint: 'Pick a position from the list to see its details.',
                }}
                sidebarList={{
                    search: { search, onSearch },
                    filters: sidebarFilters,
                }}
                prominentHeaderButton={{
                    icon: <FaRegPenToSquare size={20} />,
                    label: 'Create Position',
                    onClick: () => {
                        formControls.current?.create()
                        setSidebarMobileVisible(false)
                    },
                }}
                sidebarBody={
                    <SidebarBody<Position>
                        items={positions}
                        isLoading={positionHierarchy.isPending}
                        error={positionHierarchy.error}
                        onRetry={() => void positionHierarchy.refetch()}
                        selectedKey={selectedPosition?.id}
                        renderItem={(position) => ({
                            key: position.id,
                            label: position.name,
                            subtitle: positionTypeLabels[position.type],
                            tagCount:
                                position.type !== PositionTypes.POSITION
                                    ? undefined
                                    : (position.seats ??
                                      position.userIds.length),
                            buttonType:
                                position.type !== PositionTypes.POSITION
                                    ? 'group'
                                    : 'default',
                            children: position.childRelationships
                                .map(({ id }) => positionById.get(id))
                                .filter((child) => child != null)
                                .sort((a, b) => a.name.localeCompare(b.name)),
                            href: `/volunteer_dashboard/panels/positions?positionId=${position.id}`,
                            onClick: (event) => {
                                event.preventDefault()
                                const selected = handleSelectItem(position)
                                if (selected) {
                                    setSidebarMobileVisible(false)
                                }
                            },
                        })}
                    />
                }
            >
                <div className={styles.detailPane}>
                    <MobileSidebarBackButton
                        label="Positions"
                        sidebarMobileVisible={sidebarMobileVisible}
                        onBack={() => {
                            setSidebarMobileVisible(true)
                            setSelectedPosition(null)
                        }}
                    />
                    <Form<Position>
                        key={selectedPosition?.id}
                        className={styles.positionForm}
                        form={selectedPosition}
                        title={
                            formState?.mode == 'create'
                                ? 'New Position'
                                : (selectedPosition?.name ?? 'Position')
                        }
                        saving={isSaving}
                        onUpdate={setFormState}
                        onSave={handleSave}
                        onCreate={handleCreate}
                        onCancel={() => setFormState(null)}
                        showCreateButton={false}
                        controlsRef={formControls}
                        onDelete={handleDelete}
                        deleteInEditMode
                    >
                        <List title="Details">
                            <TextRow
                                label="Name"
                                field="name"
                                indicator="required"
                            />
                            <DropdownRow
                                label="Type"
                                getter={(form: Position) => form.type}
                                setter={(form: Position, value) => ({
                                    ...form,
                                    type: Number(value),
                                })}
                                options={positionTypeOptions}
                            />
                            <StepperRow
                                label="Seats"
                                field="seats"
                                min={0}
                                nullLabel="Uncapped"
                                nullIcon={<FaInfinity aria-hidden="true" />}
                                setter={(form: Position, value) => ({
                                    ...form,
                                    seats: value === 0 ? null : (value ?? null),
                                })}
                            />
                        </List>
                        {formState?.mode !== 'create' && selectedPosition && (
                            <>
                                {(seats == null || seats > 0) && (
                                    <OccupantsField
                                        label="People"
                                        field="userIds"
                                        allUsers={
                                            positionHierarchy.data?.users ?? []
                                        }
                                        userSearchQuery={userSearchQuery}
                                        userSearch={userSearch}
                                        onUserSearch={onUserSearch}
                                    />
                                )}
                                <SubordinatesField
                                    label="Subordinates"
                                    field="childRelationships"
                                    positionById={positionById}
                                    allPositions={
                                        positionHierarchy.data?.positions ?? []
                                    }
                                    currentPositionId={selectedPosition.id}
                                    userMap={pageUserMap}
                                />
                                <List title="Permissions">
                                    <PermissionRows />
                                </List>
                            </>
                        )}
                    </Form>
                </div>
            </Panel>
        </ProtectedPanel>
    )

    return renderWholePage()
}

function PermissionRows() {
    const { query } = usePaginatedSearch('/permissions', zPermission, {
        all: true,
        search: { sort: SortDirection.ASC, limit: 100 },
    })

    const permissions = [...(query.data?.data ?? [])].sort(
        (a, b) => a.id - b.id
    )

    if (query.isPending)
        return <AddListEmptyRow>Loading permissions...</AddListEmptyRow>
    if (query.error)
        return (
            <AddListEmptyRow>
                <span role="alert">
                    Error: {parseErrorMessage(query.error)}
                </span>
            </AddListEmptyRow>
        )
    if (permissions.length === 0)
        return <AddListEmptyRow>No permissions</AddListEmptyRow>

    return permissions.map((permission) => (
        <ToggleRow
            key={permission.id}
            label={permission.name}
            getter={(form: Position) =>
                form.permissions.some(
                    (assigned) => assigned.id === permission.id
                )
            }
            setter={(form: Position, checked) => ({
                ...form,
                permissions: checked
                    ? form.permissions.some(
                          (assigned) => assigned.id === permission.id
                      )
                        ? form.permissions
                        : [...form.permissions, permission]
                    : form.permissions.filter(
                          (assigned) => assigned.id !== permission.id
                      ),
            })}
        />
    ))
}

interface SubordinatesFieldProps extends FormFieldProps<
    Position,
    Relationship[]
> {
    positionById: Map<number, Position>
    allPositions: Position[]
    currentPositionId: number
    userMap: Map<number, UserProfile>
}

function SubordinatesField(props: SubordinatesFieldProps) {
    const { getter, onChange } = useConfigure(
        props,
        useCallback(() => true, [])
    )

    const editing = props.dynamic?.editing ?? false
    const childRelationships = getter(props.dynamic!.form) ?? []
    const [pickerOpen, setPickerOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')

    const handleRemove = (idToRemove: number) => {
        onChange(childRelationships.filter((rel) => rel.id !== idToRemove))
    }

    const handleAdd = (id: number) => {
        if (!childRelationships.some((rel) => rel.id === id)) {
            onChange([
                ...childRelationships,
                { id, type: RelationshipTypes.OWNER },
            ])
        }
        setPickerOpen(false)
        setSearchQuery('')
    }

    const handleChangeType = (id: number, type: RelationshipTypes) => {
        onChange(
            childRelationships.map((rel) =>
                rel.id === id ? { ...rel, type } : rel
            )
        )
    }

    const filteredPositions = (() => {
        const excluded = new Set([
            props.currentPositionId,
            ...childRelationships.map((rel) => rel.id),
        ])
        return props.allPositions
            .filter(
                (p) =>
                    !excluded.has(p.id) &&
                    p.name.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .sort((a, b) => a.name.localeCompare(b.name))
    })()

    return (
        <>
            <List title="Subordinates" editing={editing}>
                {childRelationships.length === 0 && !editing && (
                    <AddListEmptyRow>No subordinates</AddListEmptyRow>
                )}
                {childRelationships.map(({ id, type }) => {
                    const name =
                        props.positionById.get(id)?.name ?? `Unknown (${id})`
                    const pos = props.allPositions.find((p) => p.id === id)
                    const assignedUsers = (pos?.userIds ?? [])
                        .map((uid) => props.userMap.get(uid))
                        .filter(Boolean)
                    return (
                        <AddListItem
                            key={id}
                            label={name}
                            onRemove={() => handleRemove(id)}
                            accessory={
                                <span className={styles.subPositionTags}>
                                    {editing ? (
                                        <select
                                            className={
                                                styles.relationshipSelect
                                            }
                                            value={type}
                                            aria-label={`Relationship type for ${name}`}
                                            onChange={(event) =>
                                                handleChangeType(
                                                    id,
                                                    Number(event.target.value)
                                                )
                                            }
                                        >
                                            {relationshipTypeOptions.map(
                                                (option) => (
                                                    <option
                                                        key={option.value}
                                                        value={option.value}
                                                    >
                                                        {option.label}
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    ) : (
                                        <span className={styles.subPositionTag}>
                                            {relationshipTypeLabels[type]}
                                        </span>
                                    )}
                                    {assignedUsers.length > 0 ? (
                                        assignedUsers.map((u) => (
                                            <span
                                                key={u!.id}
                                                className={
                                                    styles.subPositionTag
                                                }
                                            >
                                                {getUserDisplayName(u)}
                                            </span>
                                        ))
                                    ) : (
                                        <span className={styles.subPositionTag}>
                                            Unfilled
                                        </span>
                                    )}
                                </span>
                            }
                        />
                    )
                })}
                {editing && (
                    <AddListButton onClick={() => setPickerOpen(true)}>
                        Add Subordinate Positions
                    </AddListButton>
                )}
            </List>

            <SearchModal
                open={pickerOpen}
                onClose={() => {
                    setPickerOpen(false)
                    setSearchQuery('')
                }}
                title="Add Subordinates"
                subtitle="Search for a position to add as a subordinate."
                searchValue={searchQuery}
                onSearchChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setSearchQuery(e.target.value)
                }
            >
                {filteredPositions.map((p) => (
                    <button
                        key={p.id}
                        type="button"
                        className={styles.pickerItem}
                        onClick={() => handleAdd(p.id)}
                    >
                        {p.name}
                    </button>
                ))}
                {filteredPositions.length === 0 && (
                    <div className={styles.pickerEmpty}>
                        No positions available
                    </div>
                )}
            </SearchModal>
        </>
    )
}

interface OccupantsFieldProps extends FormFieldProps<Position, number[]> {
    allUsers: UserProfile[]
    userSearchQuery: {
        data?: PaginatedResponse<UserProfile>
        isPending: boolean
    }
    userSearch: SearchRequest
    onUserSearch: (req: SearchRequest) => void
}

function OccupantsField(props: OccupantsFieldProps) {
    const { getter, onChange } = useConfigure(
        props,
        useCallback(() => true, [])
    )

    const editing = props.dynamic?.editing ?? false
    const userIds = getter(props.dynamic!.form) ?? []
    const seats = props.dynamic!.form.seats
    const openSeats = seats === null ? 0 : Math.max(seats - userIds.length, 0)
    const atCapacity = seats !== null && openSeats === 0
    const assignmentRows = seats === null ? Number(editing) : openSeats
    const [pickerOpen, setPickerOpen] = useState(false)

    const userMap = new Map<number, UserProfile>()
    for (const u of props.allUsers) {
        userMap.set(u.id, u)
    }
    for (const u of props.userSearchQuery.data?.data ?? []) {
        userMap.set(u.id, u)
    }

    const handleRemove = (idToRemove: number) => {
        onChange(userIds.filter((id) => id !== idToRemove))
    }

    const handleAdd = (id: number) => {
        if (!userIds.includes(id) && !atCapacity) {
            onChange([...userIds, id])
        }
        setPickerOpen(false)
        props.onUserSearch({ ...props.userSearch, query: '' })
    }

    const searchResults = (() => {
        const excluded = new Set(userIds)
        return (props.userSearchQuery.data?.data ?? []).filter(
            (u) => !excluded.has(u.id)
        )
    })()

    const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
        props.onUserSearch({ ...props.userSearch, query: e.target.value })
    }

    return (
        <>
            <List title="People" editing={editing}>
                {seats === null && userIds.length === 0 && !editing && (
                    <AddListEmptyRow>No people assigned</AddListEmptyRow>
                )}
                {userIds.map((id) => {
                    const user = userMap.get(id)
                    const name = getUserDisplayName(user)
                    return (
                        <AddListItem
                            key={id}
                            label={
                                user?.firstName && user?.lastName ? (
                                    name
                                ) : (
                                    <span
                                        className={
                                            styles.subPositionEntryTextSub
                                        }
                                    >
                                        {name}
                                    </span>
                                )
                            }
                            removeLabel={name}
                            onRemove={() => handleRemove(id)}
                        />
                    )
                })}
                {Array.from({ length: assignmentRows }, (_, index) =>
                    editing ? (
                        <AddListButton
                            key={`open-seat-${index}`}
                            onClick={() => setPickerOpen(true)}
                        >
                            Assign Member
                        </AddListButton>
                    ) : (
                        <AddListEmptyRow key={`open-seat-${index}`}>
                            Unfilled Seat
                        </AddListEmptyRow>
                    )
                )}
            </List>

            <SearchModal
                open={pickerOpen}
                onClose={() => {
                    setPickerOpen(false)
                    props.onUserSearch({ ...props.userSearch, query: '' })
                }}
                title="Assign Member"
                subtitle="Search for a member to assign to this position."
                searchValue={props.userSearch.query ?? ''}
                onSearchChange={handleSearchChange}
            >
                {searchResults.map((u) => {
                    const hasName = !!(u.firstName && u.lastName)
                    const discord = u.discordUsers?.[0]?.username
                    return (
                        <button
                            key={u.id}
                            type="button"
                            className={styles.pickerItem}
                            onClick={() => handleAdd(u.id)}
                        >
                            {hasName && (
                                <span className={styles.pickerItemName}>
                                    {`${u.firstName} ${u.lastName}`}
                                </span>
                            )}
                            <span className={styles.pickerItemSub}>
                                {discord
                                    ? `@${discord}`
                                    : (u.email ?? `User #${u.id}`)}
                            </span>
                        </button>
                    )
                })}
                {searchResults.length === 0 &&
                    !props.userSearchQuery.isPending && (
                        <div className={styles.pickerEmpty}>
                            No members available
                        </div>
                    )}
                {props.userSearchQuery.isPending && (
                    <div className={styles.pickerEmpty}>Loading...</div>
                )}
            </SearchModal>
        </>
    )
}
