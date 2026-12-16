'use client'

import {
    PositionTypes,
    type Position,
    type Line,
    type HandleSide,
    type UserProfile,
    type BranchPoint,
} from '../api/domain/chart.types'
import {
    lineEndpoints,
    isMovablePoint,
    resolveLinePoints,
} from '../api/domain/lineGraph'
import styles from '../page.module.css'
import type { ChartSelection } from '../sidebar/MultiSelectionDetails'
import {
    connectionRadius,
    GroupResizeContext,
    nodeTypes,
    TitleHeightContext,
} from './ChartCanvasNodes'
import { ChartControls, type ChartControlsProps } from './ChartControls'
import { ChartLoading } from './ChartLoading'
import { GroupDragContext } from './GroupDragContext'
import { HelperLinesOverlay } from './HelperLinesOverlay'
import {
    LineEditingContext,
    type DirectionChevronMode,
    type LinePointCoordinates,
} from './LineEditingContext'
import { NodeDragAngleGuides } from './NodeDragAngleGuides'
import { PositionEdge } from './PositionEdge'
import type { ChartClipboard } from './chartClipboard'
import {
    linePointNodes,
    linePointNodeType,
    linePointRadius,
} from './linePointNodes'
import { canConnectPositions } from './positions.connections'
import { findNewPosition, snapNodeCenters } from './positions.placement'
import { positionsToGraph, hiddenNodeIds } from './positionsToGraph'
import type { FlowAnchor } from './tooltip/ChartTooltip'
import { useChartAlignment } from './useChartAlignment'
import { useChartClipboard } from './useChartClipboard'
import { useChartEdges } from './useChartEdges'
import { useChartSelection } from './useChartSelection'
import {
    groupAtPoint,
    pointGroupChanges,
    regroupTarget,
    useGroupDrag,
} from './useGroupDrag'
import { useGroupPointCarry } from './useGroupPointCarry'
import {
    Background,
    ConnectionMode,
    ConnectionLineType,
    ReactFlow,
    applyNodeChanges,
    type Node,
    type OnNodesChange,
    type ReactFlowInstance,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import deepEqual from 'deep-equal'
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useImperativeHandle,
    type ReactNode,
    type Ref,
} from 'react'

const edgeTypes = { basic: PositionEdge }
const emptyLines: Line[] = []
const emptyBranchPoints: BranchPoint[] = []
const snapGrid: [number, number] = [5, 5]
const fitViewOptions = { padding: 0.15, minZoom: 0.05 }

export interface ChartCanvasHandle {
    getNewPositionCoordinates: () => { x: number; y: number }
    getNewLinePointCoordinates: (lineId: string) => { x: number; y: number }
    groupAt: (coordinates: { x: number; y: number }) => number | undefined
    duplicateSelection: () => void
    clearSelection: () => void
}

const groupIdAt = (nodes: Node[], coordinates: { x: number; y: number }) => {
    const id = groupAtPoint(nodes, coordinates)
    return id === undefined ? undefined : Number(id)
}

interface ChartCanvasProps extends ChartControlsProps {
    onMoveLinePoints?: (coordinates: LinePointCoordinates) => void
    onPasteSelection?: (
        clipboard: ChartClipboard,
        at: { x: number; y: number }
    ) => ChartClipboard
    onCutSelection?: (ids: number[]) => void
    showHitboxes?: boolean
    directionChevrons?: DirectionChevronMode
    onSelectPoint?: (lineId: string, pointId: string) => void
    onRemovePoint?: (
        lineId: string,
        pointId: string,
        targetPointId: string
    ) => void
    onBranch?: (
        lineId: string,
        pointId: string,
        targetId: number,
        handle: HandleSide
    ) => void
    onMergeBranch?: (
        lineId: string,
        pointId: string,
        targetPointId: string
    ) => void
    onPointCoordinates?: (coordinates: LinePointCoordinates) => void
    pointCoordinates?: LinePointCoordinates
    onGroupBoundsChange?: (
        bounds: Map<number, NonNullable<Position['groupBounds']>>
    ) => void
    controlsRef?: Ref<ChartCanvasHandle>
    positions: Position[]
    lines?: Line[]
    branchPoints?: BranchPoint[]
    onChangeBranchPoint?: (point: BranchPoint) => void
    selectedLineId?: string
    selectedPointId?: string
    onSelectLine?: (id: string | null) => void
    onChangeLine?: (line: Line) => void
    users?: UserProfile[]
    selectedPositionId?: number
    onSelectPosition: (position: Position | null) => void
    onCoordinatesChange?: (
        id: number,
        coordinates: { x: number; y: number }
    ) => void
    onRegroup?: (
        id: number,
        parentGroupId: number | undefined,
        coordinates: { x: number; y: number }
    ) => void
    onPointGroupsChange?: (groups: Record<string, number | undefined>) => void
    onConnectPositions?: (
        sourceId: number,
        targetId: number,
        handles?: { sourceHandle: HandleSide; targetHandle: HandleSide }
    ) => void
    renderTooltip?: (
        positionId: number,
        controls: { duplicate: () => void }
    ) => ReactNode
    renderLineTooltip?: (lineId: string, at: FlowAnchor) => ReactNode
    deletingLineIds?: ReadonlySet<string>
    roleMemberIds?: ReadonlySet<number>
    onSelectionChange?: (selection: ChartSelection) => void
    renderPointTooltip?: (
        lineId: string,
        pointId: string,
        at: FlowAnchor
    ) => ReactNode
    placingPointLineId?: string | null
    onPointPlaced?: () => void
    drawingBranchPointId?: string | null
    onBranchDrawn?: (completed: boolean) => void
    isLoading: boolean
    error: string | null
}

type EditControls = ChartCanvasProps['editControls']

const editingEnabled = (editControls: EditControls) =>
    Boolean(editControls?.isEditing && !editControls.disabled)

const unlessDragging = <T,>(
    renderer: T | undefined,
    editControls: EditControls,
    dragging: boolean
): T | undefined =>
    !editControls?.disabled && !dragging ? renderer : undefined

const selectedLinePointIds = (
    nodes: Node[],
    selectedPointId?: string
): Set<string> =>
    new Set([
        ...(selectedPointId ? [selectedPointId] : []),
        ...nodes.flatMap((node) =>
            node.selected &&
            node.type === linePointNodeType &&
            typeof node.data.pointId === 'string'
                ? [node.data.pointId]
                : []
        ),
    ])

const tooltipLineIdOf = (
    selectedNodes: Node[],
    directLineIds: string[],
    expandedLineId: string | null
) => {
    const lineOwnerId =
        directLineIds.length === 1
            ? directLineIds[0]
            : directLineIds.find((id) => id === expandedLineId)
    return selectedNodes.length === 0 ? lineOwnerId : undefined
}

const chartSelectionKey = (options: {
    selectedNodes: Node[]
    directLineIds: string[]
    expandedLineId: string | null
    selectedPointId?: string
    selectedLineId?: string
    pointIds: Set<string>
}) =>
    JSON.stringify({
        positionIds: options.selectedNodes.map(({ id }) => Number(id)),
        lineIds: options.directLineIds.includes(options.expandedLineId ?? '')
            ? [options.expandedLineId]
            : options.directLineIds.filter(
                  (id) =>
                      !(
                          options.selectedPointId &&
                          id === options.selectedLineId
                      )
              ),
        pointIds: [...options.pointIds],
    })

const tooltipNodeOf = (options: {
    editControls: EditControls
    selectedNodes: Node[]
    directLineIds: string[]
    dragging: boolean
    groupDragActive: boolean
}) =>
    options.editControls &&
    !options.editControls.disabled &&
    options.selectedNodes.length === 1 &&
    options.directLineIds.length === 0 &&
    !options.dragging &&
    !options.groupDragActive
        ? options.selectedNodes[0]
        : undefined

const clipboardControlsOf = (
    editControls: EditControls,
    clipboard: {
        canCopy: boolean
        canEdit: boolean
        canPaste: boolean
        run: (action: 'copy' | 'cut' | 'paste') => void
    }
) =>
    editControls
        ? {
              visible: !(!editControls.isEditing && !clipboard.canCopy),
              canCopy: clipboard.canCopy,
              canEdit: clipboard.canEdit,
              canPaste: clipboard.canPaste,
              copy: () => clipboard.run('copy'),
              cut: () => clipboard.run('cut'),
              paste: () => clipboard.run('paste'),
          }
        : undefined

const sameRenderedNode = (
    current: Node,
    node: Node,
    sameSize: boolean,
    selected: boolean,
    hidden: boolean
) =>
    deepEqual(current.data, node.data) &&
    current.ariaLabel === node.ariaLabel &&
    sameSize &&
    current.parentId === node.parentId &&
    Boolean(current.selected) === selected &&
    Boolean(current.hidden) === hidden

// Reuses the cached (possibly dragged) node while refreshing rendered fields.
function reconcileNode(
    node: Node,
    cached: Node | undefined,
    options: {
        selected: boolean
        isEditing: boolean
        pointsDraggable: boolean
        userHidden: boolean
    }
): Node {
    const isPoint = node.type === linePointNodeType
    const current = isPoint
        ? { ...node, measured: cached?.measured, dragging: cached?.dragging }
        : (cached ?? node)
    const sameSize =
        current.style?.width === node.style?.width &&
        current.style?.height === node.style?.height
    const hidden =
        !options.isEditing &&
        (node.data.type === PositionTypes.PERMISSION_GROUP ||
            options.userHidden)
    if (
        !isPoint &&
        sameRenderedNode(current, node, sameSize, options.selected, hidden)
    )
        return current
    return {
        ...current,
        style: node.style,
        ...(isPoint && {
            draggable: options.pointsDraggable,
            style: {
                ...node.style,
                pointerEvents: options.selected ? 'all' : 'none',
            },
        }),
        data: node.data,
        ariaLabel: node.ariaLabel,
        ...(!sameSize && {
            measured: undefined,
            width: undefined,
            height: undefined,
        }),
        selected: options.selected,
        hidden,
    }
}

export function ChartCanvas({
    onMoveLinePoints,
    onPasteSelection,
    onCutSelection,
    showHitboxes = true,
    directionChevrons = 'all',
    onSelectPoint,
    onRemovePoint,
    controlsRef,
    positions,
    lines = emptyLines,
    branchPoints = emptyBranchPoints,
    onChangeBranchPoint,
    selectedLineId,
    selectedPointId,
    onSelectLine,
    onChangeLine,
    onPointCoordinates,
    pointCoordinates,
    onBranch,
    onMergeBranch,
    users,
    selectedPositionId,
    onSelectPosition,
    onCoordinatesChange,
    onRegroup,
    onPointGroupsChange,
    onGroupBoundsChange,
    onConnectPositions,
    renderTooltip,
    renderLineTooltip,
    deletingLineIds,
    roleMemberIds,
    onSelectionChange,
    renderPointTooltip,
    placingPointLineId,
    onPointPlaced,
    drawingBranchPointId,
    onBranchDrawn,
    isLoading,
    error,
    editControls,
}: ChartCanvasProps) {
    const containerRef = useRef<HTMLDivElement>(null)
    const mousePosition = useRef<{ x: number; y: number } | null>(null)
    const [flowReady, setFlowReady] = useState(false)
    const {
        guides: alignmentGuides,
        alignDuringDrag,
        finishNodeChanges,
        prepareDraggedNodes,
        clear: clearAlignment,
    } = useChartAlignment()
    const groupDrag = useGroupDrag(positions, clearAlignment)
    const groupPointCarry = useGroupPointCarry()
    const nameOf = useCallback(
        (id: string) =>
            positions.find((position) => String(position.id) === id)?.name ??
            'group',
        [positions]
    )
    const flowRef = useRef<Pick<
        ReactFlowInstance,
        'screenToFlowPosition' | 'getNodes' | 'getInternalNode' | 'fitView'
    > | null>(null)
    const fittedAfterLoad = useRef(false)
    useEffect(() => {
        if (isLoading || !flowReady || fittedAfterLoad.current) return
        fittedAfterLoad.current = true
        void flowRef.current?.fitView(fitViewOptions)
    }, [isLoading, flowReady])
    const [titleHeights, setTitleHeights] = useState<Record<string, number>>({})
    const reportTitleHeight = useCallback((id: string, height: number) => {
        if (height <= 0) return
        setTitleHeights((previous) =>
            previous[id] === height ? previous : { ...previous, [id]: height }
        )
    }, [])
    const graph = useMemo(
        () =>
            positionsToGraph(
                positions,
                users,
                titleHeights,
                lines,
                branchPoints,
                roleMemberIds
            ),
        [positions, users, titleHeights, lines, branchPoints, roleMemberIds]
    )
    const layoutKey = useMemo(
        () =>
            JSON.stringify({
                editing: Boolean(editControls?.isEditing),
                nodes: graph.nodes.map(({ id, parentId, position, type }) => ({
                    id,
                    parentId,
                    position,
                    type,
                })),
            }),
        [graph.nodes, editControls?.isEditing]
    )
    const [nodeState, setNodeState] = useState<{
        layoutKey: string
        nodes: Record<
            string,
            {
                node: Node
            }
        >
    }>({ layoutKey, nodes: {} })
    // TODO: Resolve Eslint error by separating state changes and effect.
    useLayoutEffect(() => {
        if (!editControls?.isEditing) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setNodeState({ layoutKey, nodes: {} })
            clearAlignment()
        }
    }, [editControls?.isEditing, layoutKey, clearAlignment])
    const {
        selectedEdges,
        onEdgesChange,
        selectNode,
        selectPastedNodes,
        clearNodeSelection,
        clearSelectedEdges,
        selectEdge,
        selectEdges,
        toggleNode,
        recordNodeSelection,
        isNodeSelected,
    } = useChartSelection(selectedPositionId)
    const [expandedLineId, setExpandedLineId] = useState<string | null>(null)
    const { edges, onMouseEnter, onMouseLeave } = useChartEdges({
        graphEdges: graph.edges,
        lines,
        selectedEdges,
        selectedLineId,
        expandedLineId,
    })
    const selectableNodes = useMemo(
        () => [...graph.nodes, ...linePointNodes(lines, branchPoints)],
        [graph.nodes, lines, branchPoints]
    )
    const pointsDraggable = Boolean(
        editingEnabled(editControls) && onMoveLinePoints
    )
    const isEditing = Boolean(editControls?.isEditing)
    const hiddenPositionIds = useMemo(
        () => hiddenNodeIds(graph.nodes),
        [graph.nodes]
    )
    const nodes = useMemo<Node[]>(
        () =>
            selectableNodes.map((node) =>
                reconcileNode(
                    node,
                    nodeState.layoutKey === layoutKey
                        ? nodeState.nodes[node.id]?.node
                        : undefined,
                    {
                        selected: isNodeSelected(node.id),
                        isEditing,
                        pointsDraggable,
                        userHidden: hiddenPositionIds.has(node.id),
                    }
                )
            ),
        [
            selectableNodes,
            nodeState,
            layoutKey,
            isNodeSelected,
            pointsDraggable,
            isEditing,
            hiddenPositionIds,
        ]
    )
    const { canCopy, canEdit, canPaste, clipboardAction, onKeyDown } =
        useChartClipboard({
            positions,
            lines,
            branchPoints,
            nodes,
            coordinateOffsets: graph.coordinateOffsets,
            groupBounds: graph.groupBounds,
            isEditing: Boolean(editControls?.isEditing),
            disabled: Boolean(editControls?.disabled),
            flowReady,
            flowRef,
            containerRef,
            mousePosition,
            selectPastedNodes,
            clearNodeSelection,
            clearSelectedEdges,
            onPasteSelection,
            onCutSelection,
            onSelectLine,
            onStartEditing: editControls?.onEdit,
        })
    useImperativeHandle(controlsRef, () => ({
        getNewLinePointCoordinates: (lineId) => {
            const line = lines.find(({ id }) => id === lineId)
            const flow = flowRef.current
            if (!line || !flow)
                throw new Error('The line is not ready to add a point.')
            const { source, target } = lineEndpoints(line)
            const endpointCoordinates = (endpoint: typeof source) => {
                if (endpoint.kind === 'branchpoint') {
                    const point = branchPoints.find(
                        ({ id }) => id === endpoint.id
                    )
                    if (!point) throw new Error('The branchpoint is missing.')
                    return point.coordinates
                }
                const internal = flow.getInternalNode(
                    String(endpoint.positionId)
                )
                if (!internal)
                    throw new Error('The line endpoint is not measured yet.')
                const handles = internal.internals.handleBounds
                const handle = [
                    ...(handles?.source ?? []),
                    ...(handles?.target ?? []),
                ].find(({ id }) => id === endpoint.handle)
                if (!handle)
                    throw new Error('The line handle is not measured yet.')
                return {
                    x:
                        internal.internals.positionAbsolute.x +
                        handle.x +
                        handle.width / 2,
                    y:
                        internal.internals.positionAbsolute.y +
                        handle.y +
                        handle.height / 2,
                }
            }
            const last = resolveLinePoints(line, branchPoints).points.at(-2)
            const before =
                last && isMovablePoint(last)
                    ? last.coordinates
                    : endpointCoordinates(source)
            const after = endpointCoordinates(target)
            return { x: (before.x + after.x) / 2, y: (before.y + after.y) / 2 }
        },
        getNewPositionCoordinates: () => {
            const flow = flowRef.current
            const bounds = containerRef.current?.getBoundingClientRect()
            if (!flow || !bounds)
                throw new Error('The chart is not ready to create a position.')
            const center = flow.screenToFlowPosition(
                {
                    x: bounds.left + bounds.width / 2,
                    y: bounds.top + bounds.height / 2,
                },
                { snapToGrid: false }
            )
            return findNewPosition(
                center,
                flow
                    .getNodes()
                    .filter((node) => node.type !== linePointNodeType)
                    .map((node) => {
                        const internal = flow.getInternalNode(node.id)
                        return {
                            ...(internal?.internals.positionAbsolute ??
                                node.position),
                            width:
                                node.measured?.width ??
                                node.width ??
                                Number(node.style?.width ?? 240),
                            height:
                                node.measured?.height ??
                                node.height ??
                                Number(node.style?.height ?? 88),
                        }
                    })
            )
        },
        groupAt: (coordinates) =>
            groupIdAt(flowRef.current?.getNodes() ?? [], coordinates),
        duplicateSelection: () => clipboardAction('duplicate'),
        clearSelection: () => {
            clearNodeSelection()
            clearSelectedEdges()
            setExpandedLineId(null)
        },
    }))
    const selectedNodes = nodes.filter(
        (node) => node.selected && node.type !== linePointNodeType
    )
    const directLineIds = edges.flatMap((edge) =>
        edge.data?.directlySelected ? [edge.id] : []
    )
    const dragging = nodes.some((node) => node.dragging)
    const selectedPointIds = selectedLinePointIds(nodes, selectedPointId)
    const tooltipLineId = tooltipLineIdOf(
        selectedNodes,
        directLineIds,
        expandedLineId
    )
    const selectionKey = chartSelectionKey({
        selectedNodes,
        directLineIds,
        expandedLineId,
        selectedPointId,
        selectedLineId,
        pointIds: selectedPointIds,
    })
    const reportSelection = useRef(onSelectionChange)
    useLayoutEffect(() => {
        reportSelection.current = onSelectionChange
    })
    useEffect(() => {
        reportSelection.current?.(JSON.parse(selectionKey) as ChartSelection)
    }, [selectionKey])
    const tooltipNode = tooltipNodeOf({
        editControls,
        selectedNodes,
        directLineIds,
        dragging,
        groupDragActive: Boolean(groupDrag.feedback),
    })
    const onNodesChange: OnNodesChange = (changes) => {
        const resizingIds = new Set(
            changes.flatMap((change) =>
                change.type === 'dimensions' && change.resizing
                    ? [change.id]
                    : []
            )
        )
        const parentOf = new Map(
            nodes.map(({ id, parentId }) => [id, parentId])
        )
        const poppedIds = groupDrag.poppedIds()
        let moved = snapNodeCenters(
            applyNodeChanges(changes, nodes),
            new Set(
                changes.flatMap((change) => {
                    if (change.type !== 'position' || !change.position)
                        return []
                    const parentId = parentOf.get(change.id)
                    const resizing =
                        resizingIds.has(change.id) ||
                        (parentId !== undefined && resizingIds.has(parentId))
                    return resizing || poppedIds.has(change.id)
                        ? []
                        : [change.id]
                })
            )
        )
        const desired = new Map(
            changes.flatMap((change) =>
                change.type === 'position' && change.position && change.dragging
                    ? [[change.id, change.position] as const]
                    : []
            )
        )
        const draggingIds = new Set(desired.keys())
        if (
            draggingIds.size &&
            editControls?.isEditing &&
            !editControls.disabled
        ) {
            moved = alignDuringDrag(
                moved,
                new Set([...draggingIds].filter((id) => !poppedIds.has(id)))
            )
            moved = groupDrag.update(moved, draggingIds, desired)
        }
        const dragEnded = changes.some(
            (change) => change.type === 'position' && change.dragging === false
        )
        moved = finishNodeChanges(moved, dragEnded)
        const carry = groupPointCarry.update(
            nodes,
            moved,
            draggingIds,
            dragEnded
        )
        moved = carry.nodes
        if (changes.some((change) => change.type === 'select'))
            recordNodeSelection(moved)
        const pointChanges: LinePointCoordinates = { ...carry.points }
        for (const change of changes) {
            if (change.type !== 'position' || !change.position) continue
            const pointNode = moved.find(
                (node) =>
                    node.id === change.id && node.type === linePointNodeType
            )
            if (pointNode && typeof pointNode.data.pointId === 'string')
                pointChanges[pointNode.data.pointId] = {
                    x: pointNode.position.x + linePointRadius,
                    y: pointNode.position.y + linePointRadius,
                }
        }
        if (
            editControls?.isEditing &&
            !editControls.disabled &&
            Object.keys(pointChanges).length
        )
            onMoveLinePoints?.(pointChanges)
        if (moved.every((node, index) => node === nodes[index])) return
        setNodeState({
            layoutKey,
            nodes: Object.fromEntries(moved.map((node) => [node.id, { node }])),
        })
    }
    const saveDraggedNodes = (draggedNodes: Node[]) => {
        const session = groupDrag.finish()
        if (!editControls?.isEditing || editControls.disabled) return
        onGroupBoundsChange?.(graph.groupBounds)
        const regrouped =
            session?.kind === 'node' &&
            session.targetGroupId !== session.sourceGroupId
                ? session
                : undefined
        if (regrouped) {
            const { parentGroupId, coordinates } = regroupTarget(
                regrouped,
                nodes,
                graph.groupBounds
            )
            onRegroup?.(Number(regrouped.nodeId), parentGroupId, coordinates)
        }
        const { nodes: snapped, movedIds } = prepareDraggedNodes(
            nodes,
            draggedNodes
        )
        const pointGroups = pointGroupChanges(
            nodes,
            snapped.filter(({ id }) => movedIds.has(id))
        )
        if (Object.keys(pointGroups).length) onPointGroupsChange?.(pointGroups)
        for (const moved of snapped.filter(
            ({ id, type }) =>
                movedIds.has(id) &&
                type !== linePointNodeType &&
                id !== regrouped?.nodeId
        )) {
            const offset = graph.coordinateOffsets.get(moved.id)
            onCoordinatesChange?.(Number(moved.id), {
                x: moved.position.x - (offset?.x ?? 0),
                y: moved.position.y - (offset?.y ?? 0),
            })
        }
    }
    const resizeGroup = (
        id: string,
        box: { x: number; y: number; width: number; height: number }
    ) => {
        if (!editControls?.isEditing || editControls.disabled) return
        const node = graph.nodes.find((item) => item.id === id)
        const bounds = graph.groupBounds.get(Number(id))
        if (!node || !bounds) return
        const left = bounds.x + box.x - node.position.x
        const top = bounds.y + box.y - node.position.y
        // Saved bounds must contain the group's origin, so shrinking past it moves the origin instead.
        const dx = Math.max(0, left)
        const dy = Math.max(0, top)
        if (dx || dy)
            for (const position of positions) {
                const sign =
                    String(position.id) === id
                        ? 1
                        : String(position.parentGroupId) === id
                          ? -1
                          : 0
                if (!sign || !position.coordinates) continue
                onCoordinatesChange?.(position.id, {
                    x: position.coordinates.x + sign * dx,
                    y: position.coordinates.y + sign * dy,
                })
            }
        onGroupBoundsChange?.(
            new Map([
                [
                    Number(id),
                    {
                        x: left - dx,
                        y: top - dy,
                        width: box.width,
                        height: box.height,
                    },
                ],
            ])
        )
    }

    return (
        <div
            ref={containerRef}
            tabIndex={-1}
            onPointerDownCapture={(event) => {
                if (!(
                    event.target instanceof Element &&
                    event.target.closest(
                        'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
                    )
                ))
                    event.currentTarget.focus({ preventScroll: true })
            }}
            onMouseMove={(event) => {
                mousePosition.current = { x: event.clientX, y: event.clientY }
            }}
            onKeyDown={onKeyDown}
            className={styles.chart}
            data-editing={Boolean(editControls?.isEditing)}
            data-loading={isLoading}
            role="region"
            aria-label="Chart"
            aria-busy={isLoading}
        >
            {error ? (
                <div role="alert">{error}</div>
            ) : (
                <>
                    {isLoading && <ChartLoading />}
                    <LineEditingContext.Provider
                        value={{
                            showHitboxes,
                            directionChevrons,
                            onSelectPoint,
                            onRemovePoint,
                            editing: editingEnabled(editControls),
                            onChange: onChangeLine,
                            branchPoints,
                            lines,
                            onChangeBranchPoint,
                            onPointCoordinates,
                            pointCoordinates,
                            onBranch,
                            onMergeBranch,
                            groupAt: (coordinates) =>
                                groupIdAt(nodes, coordinates),
                            selectedPointIds,
                            renderLineTooltip: unlessDragging(
                                renderLineTooltip,
                                editControls,
                                dragging
                            ),
                            tooltipPointId: selectedPointId,
                            tooltipLineId,
                            deletingLineIds,
                            renderPointTooltip: unlessDragging(
                                renderPointTooltip,
                                editControls,
                                dragging
                            ),
                            placingPointLineId,
                            onPointPlaced,
                            drawingBranchPointId,
                            onBranchDrawn,
                            onTogglePoint: (pointId) =>
                                toggleNode(
                                    `linepoint:${pointId}`,
                                    selectedPointId
                                        ? [`linepoint:${selectedPointId}`]
                                        : []
                                ),
                        }}
                    >
                        <TitleHeightContext.Provider value={reportTitleHeight}>
                            <GroupResizeContext.Provider value={resizeGroup}>
                                <GroupDragContext.Provider
                                    value={{
                                        feedback: groupDrag.feedback,
                                        nameOf,
                                    }}
                                >
                                    <ReactFlow
                                        connectionRadius={connectionRadius}
                                        onInit={(flow) => {
                                            flowRef.current = flow
                                            setFlowReady(true)
                                        }}
                                        nodes={nodes}
                                        nodeTypes={nodeTypes}
                                        edgeTypes={edgeTypes}
                                        edges={edges}
                                        onEdgesChange={onEdgesChange}
                                        onEdgeMouseEnter={(_, edge) =>
                                            onMouseEnter(edge.id)
                                        }
                                        onEdgeMouseLeave={(_, edge) =>
                                            onMouseLeave(edge.id)
                                        }
                                        onEdgeClick={(event, edge) => {
                                            if (event.shiftKey) {
                                                const next = new Set(
                                                    directLineIds
                                                )
                                                if (next.has(edge.id))
                                                    next.delete(edge.id)
                                                else next.add(edge.id)
                                                setExpandedLineId(null)
                                                selectEdges(next)
                                                onSelectLine?.(null)
                                                return
                                            }
                                            setExpandedLineId(
                                                directLineIds.length === 1 &&
                                                    directLineIds[0] === edge.id
                                                    ? edge.id
                                                    : null
                                            )
                                            selectEdge(edge.id)
                                            onSelectLine?.(edge.id)
                                        }}
                                        zIndexMode="manual"
                                        onNodesChange={onNodesChange}
                                        multiSelectionKeyCode="Shift"
                                        selectionKeyCode="Shift"
                                        onNodeClick={(event, node) => {
                                            if (node.type === linePointNodeType)
                                                return
                                            if (event.shiftKey) return
                                            clearSelectedEdges()
                                            onSelectLine?.(null)
                                            selectNode(node.id, Number(node.id))
                                            const position = positions.find(
                                                (position) =>
                                                    String(position.id) ===
                                                    node.id
                                            )
                                            if (position)
                                                onSelectPosition(position)
                                        }}
                                        onPaneClick={() => {
                                            clearNodeSelection()
                                            onSelectPosition(null)
                                            clearSelectedEdges()
                                            onSelectLine?.(null)
                                        }}
                                        nodesConnectable={Boolean(
                                            editingEnabled(editControls) &&
                                            onConnectPositions
                                        )}
                                        connectionMode={ConnectionMode.Loose}
                                        connectionLineType={
                                            ConnectionLineType.Straight
                                        }
                                        isValidConnection={({
                                            source,
                                            target,
                                        }) =>
                                            Boolean(
                                                editControls?.isEditing &&
                                                !editControls.disabled &&
                                                onConnectPositions &&
                                                canConnectPositions(
                                                    positions,
                                                    Number(source),
                                                    Number(target)
                                                )
                                            )
                                        }
                                        onConnect={({
                                            source,
                                            target,
                                            sourceHandle,
                                            targetHandle,
                                        }) => {
                                            const isSide = (
                                                value: string | null
                                            ): value is HandleSide =>
                                                value === 'top' ||
                                                value === 'right' ||
                                                value === 'bottom' ||
                                                value === 'left'
                                            if (
                                                editControls?.isEditing &&
                                                !editControls.disabled &&
                                                canConnectPositions(
                                                    positions,
                                                    Number(source),
                                                    Number(target)
                                                )
                                            )
                                                onConnectPositions?.(
                                                    Number(source),
                                                    Number(target),
                                                    {
                                                        sourceHandle: isSide(
                                                            sourceHandle
                                                        )
                                                            ? sourceHandle
                                                            : 'bottom',
                                                        targetHandle: isSide(
                                                            targetHandle
                                                        )
                                                            ? targetHandle
                                                            : 'top',
                                                    }
                                                )
                                        }}
                                        snapToGrid={false}
                                        snapGrid={snapGrid}
                                        nodesDraggable={Boolean(
                                            editControls?.isEditing &&
                                            onCoordinatesChange
                                        )}
                                        // React Flow also calls this for selection-box drags.
                                        onNodeDragStop={(
                                            _,
                                            node,
                                            draggedNodes
                                        ) => {
                                            saveDraggedNodes(
                                                draggedNodes.length
                                                    ? draggedNodes
                                                    : [node]
                                            )
                                        }}
                                        edgesReconnectable={false}
                                        deleteKeyCode={null}
                                        proOptions={{ hideAttribution: true }}
                                        panOnScroll={!isLoading}
                                        panOnDrag={!isLoading}
                                        zoomOnScroll={!isLoading}
                                        zoomOnPinch={!isLoading}
                                        zoomOnDoubleClick={!isLoading}
                                        onMoveStart={() => {
                                            if (containerRef.current)
                                                containerRef.current.dataset.moving =
                                                    'true'
                                        }}
                                        onMoveEnd={() => {
                                            if (containerRef.current)
                                                delete containerRef.current
                                                    .dataset.moving
                                        }}
                                        minZoom={0.05}
                                        fitView
                                        fitViewOptions={fitViewOptions}
                                    >
                                        <Background />
                                        <HelperLinesOverlay
                                            {...alignmentGuides}
                                        />
                                        <NodeDragAngleGuides
                                            nodes={nodes}
                                            lines={lines}
                                            branchPoints={branchPoints}
                                        />
                                        {tooltipNode &&
                                            renderTooltip?.(
                                                Number(tooltipNode.id),
                                                {
                                                    duplicate: () =>
                                                        clipboardAction(
                                                            'duplicate'
                                                        ),
                                                }
                                            )}
                                        <ChartControls
                                            editControls={editControls}
                                            clipboard={clipboardControlsOf(
                                                editControls,
                                                {
                                                    canCopy,
                                                    canEdit,
                                                    canPaste,
                                                    run: clipboardAction,
                                                }
                                            )}
                                        />
                                    </ReactFlow>
                                </GroupDragContext.Provider>
                            </GroupResizeContext.Provider>
                        </TitleHeightContext.Provider>
                    </LineEditingContext.Provider>
                </>
            )}
        </div>
    )
}
