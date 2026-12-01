'use client'

import { PositionTypes } from '../api/domain/chart.types'
import styles from '../page.module.css'
import { DragPill, useDragAttributes } from './DragPill'
import { LineEditingContext } from './LineEditingContext'
import { linePointNodeType } from './linePointNodes'
import { GROUP_BODY_INSET, GROUP_BODY_TOP_GAP } from './positions.placement'
import type { Seat } from './positionsToGraph'
import { DiscordAvatar } from '@/components/common/DiscordAvatar'
import {
    Handle,
    NodeResizeControl,
    Position as HandlePosition,
    ResizeControlVariant,
    useStore,
    type ControlPosition,
    type NodeProps,
    type ReactFlowState,
    type ResizeParams,
} from '@xyflow/react'
import type { Node } from '@xyflow/react'
import {
    createContext,
    useContext,
    useLayoutEffect,
    useRef,
    type CSSProperties,
} from 'react'

export const connectionRadius = 20

export const TitleHeightContext = createContext<
    (id: string, height: number) => void
>(() => undefined)

export const GroupResizeContext = createContext<
    ((id: string, box: ResizeParams) => void) | null
>(null)

type PositionNode = Node<{
    label: string
    seats: Seat[]
    headerHeight?: number
    type?: PositionTypes
    roleLinked?: boolean
    roleName?: string
}>

const GROUP_MIN_WIDTH = 240
const GROUP_MIN_HEIGHT = 140

const resizeControls: {
    position: ControlPosition
    variant: ResizeControlVariant
}[] = [
    ...(['top', 'right', 'bottom', 'left'] as const).map((position) => ({
        position,
        variant: ResizeControlVariant.Line,
    })),
    ...(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map(
        (position) => ({ position, variant: ResizeControlVariant.Handle })
    ),
]

const childEdge =
    (id: string, edge: 'left' | 'top' | 'right' | 'bottom') =>
    (state: ReactFlowState) => {
        const values = [...state.nodeLookup.values()].flatMap((node) => {
            if (node.parentId !== id) return []
            const { x, y } = node.position
            if (edge === 'left') return [x]
            if (edge === 'top') return [y]
            if (edge === 'right') return [x + (node.measured.width ?? 0)]
            return [y + (node.measured.height ?? 0)]
        })
        return edge === 'left' || edge === 'top'
            ? Math.min(...values)
            : Math.max(...values)
    }

function PositionHandle({
    side,
}: {
    side: 'top' | 'left' | 'right' | 'bottom'
}) {
    const { showHitboxes, editing } = useContext(LineEditingContext)
    const position = {
        top: HandlePosition.Top,
        left: HandlePosition.Left,
        right: HandlePosition.Right,
        bottom: HandlePosition.Bottom,
    }[side]
    return (
        <Handle
            id={side}
            type="source"
            position={position}
            className={styles.positionHandle}
            style={
                {
                    '--handle-hitbox-diameter': `${connectionRadius * 2}px`,
                } as CSSProperties
            }
        >
            {showHitboxes && editing && (
                <span
                    data-testid="handle-snap-hitbox"
                    aria-hidden="true"
                    className={styles.handleSnapHitbox}
                />
            )}
        </Handle>
    )
}

function NodeTitle({
    id,
    label,
    group = false,
    roleName,
}: {
    id: string
    label: string
    group?: boolean
    roleName?: string
}) {
    const ref = useRef<HTMLDivElement>(null)
    const reportHeight = useContext(TitleHeightContext)
    useLayoutEffect(() => {
        const element = ref.current
        if (!element) return
        const measure = () => reportHeight(id, element.offsetHeight)
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(element)
        return () => observer.disconnect()
    }, [id, label, group, reportHeight])
    return (
        <div
            ref={ref}
            className={group ? styles.groupTitle : styles.positionTitle}
        >
            {label.trim() ? label : group ? 'New Group' : 'New Position'}
            {roleName && (
                <span
                    className={styles.roleMark}
                    data-role-color={roleColors[roleName]}
                    title={`Role: ${roleName}`}
                >
                    *
                </span>
            )}
        </div>
    )
}

function SeatRows({ seats }: { seats: Seat[] }) {
    return (
        <>
            {seats.map((seat, index) => (
                <div className={styles.seatRow} key={index}>
                    {seat.userId === null ? (
                        'Unfilled Seat'
                    ) : (
                        <>
                            <DiscordAvatar
                                discordUserId={seat.discordId}
                                imageId={seat.image ?? undefined}
                                size={24}
                            />
                            <span>
                                {seat.name ??
                                    (seat.username
                                        ? `@${seat.username}`
                                        : 'Unknown')}
                            </span>
                        </>
                    )}
                </div>
            ))}
        </>
    )
}

function PositionGroup({
    id,
    data,
    selected,
    dragging,
    width = 0,
    height = 0,
}: NodeProps<PositionNode>) {
    const { editing } = useContext(LineEditingContext)
    const onResizeEnd = useContext(GroupResizeContext)
    const left = useStore(childEdge(id, 'left'))
    const top = useStore(childEdge(id, 'top'))
    const right = useStore(childEdge(id, 'right'))
    const bottom = useStore(childEdge(id, 'bottom'))
    const minWidth = {
        left: Math.max(GROUP_MIN_WIDTH, width - left + GROUP_BODY_INSET),
        right: Math.max(GROUP_MIN_WIDTH, right + GROUP_BODY_INSET),
    }
    const minHeight = {
        top: Math.max(
            GROUP_MIN_HEIGHT,
            height - top + (data.headerHeight ?? 0) + GROUP_BODY_TOP_GAP
        ),
        bottom: Math.max(GROUP_MIN_HEIGHT, bottom + GROUP_BODY_INSET),
    }
    const outlined =
        data.type === PositionTypes.PERMISSION_GROUP ||
        data.type === PositionTypes.DISPLAY_GROUP
    return (
        <div
            className={styles.group}
            data-selected={selected}
            data-outlined={outlined}
            {...useDragAttributes(id, dragging)}
        >
            {outlined && (
                <svg className={styles.groupOutline} aria-hidden="true">
                    <rect x={1} y={1} rx={11} />
                </svg>
            )}
            <DragPill id={id} />
            {editing &&
                selected &&
                onResizeEnd &&
                resizeControls.map(({ position, variant }) => {
                    const [vertical, horizontal] = position.includes('-')
                        ? position.split('-')
                        : position === 'left' || position === 'right'
                          ? [undefined, position]
                          : [position, undefined]
                    return (
                        <NodeResizeControl
                            key={position}
                            position={position}
                            variant={variant}
                            className={
                                variant === ResizeControlVariant.Line
                                    ? styles.resizeLine
                                    : styles.resizeHandle
                            }
                            minWidth={
                                horizontal === 'left' || horizontal === 'right'
                                    ? minWidth[horizontal]
                                    : GROUP_MIN_WIDTH
                            }
                            minHeight={
                                vertical === 'top' || vertical === 'bottom'
                                    ? minHeight[vertical]
                                    : GROUP_MIN_HEIGHT
                            }
                            onResizeEnd={(_, box) => onResizeEnd(id, box)}
                        />
                    )
                })}
            <PositionHandle side="top" />
            <PositionHandle side="left" />
            <PositionHandle side="right" />
            <NodeTitle
                id={id}
                label={data.label}
                group
                roleName={data.roleName}
            />
            <SeatRows seats={data.seats} />
            <PositionHandle side="bottom" />
        </div>
    )
}

// TODO: replace with the role group's color once groups have one
const roleColors: Record<string, string> = {
    'Senior Leadership': 'red',
    'Junior Leadership': 'blue',
    'Associate Leadership': 'green',
    'Emerging Leadership': 'yellow',
}

function PositionSeats({
    id,
    data,
    selected,
    dragging,
}: NodeProps<PositionNode>) {
    return (
        <div
            className={styles.positionNode}
            data-selected={selected}
            data-role-linked={data.roleLinked}
            data-role-color={data.roleName && roleColors[data.roleName]}
            {...useDragAttributes(id, dragging)}
        >
            <DragPill id={id} />
            <PositionHandle side="top" />
            <PositionHandle side="left" />
            <PositionHandle side="right" />
            {data.roleLinked && (
                <div
                    className={styles.positionIndicator}
                    title={data.roleName && `Role: ${data.roleName}`}
                />
            )}
            <div className={styles.positionContent}>
                <NodeTitle id={id} label={data.label} />
                <SeatRows seats={data.seats} />
            </div>
            <PositionHandle side="bottom" />
        </div>
    )
}

function LinePointSelection({ id, selected }: NodeProps) {
    return (
        <div className={styles.linePointSelection} data-selected={selected}>
            <DragPill id={id} />
        </div>
    )
}

export const nodeTypes = {
    positionGroup: PositionGroup,
    positionSeats: PositionSeats,
    [linePointNodeType]: LinePointSelection,
}
