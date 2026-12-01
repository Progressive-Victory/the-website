import {
    PositionTypes,
    isContainerType,
    type Line,
    type Position,
    type GroupBounds,
    type UserProfile,
    type BranchPoint,
} from '../api/domain/chart.types'
import { resolveLineSource, resolveLineTarget } from '../api/domain/lineGraph'
import {
    getUserDisplayName,
    positionTypeLabels,
} from '../sidebar/positions.list'
import {
    GROUP_BODY_INSET,
    GROUP_BODY_TOP_GAP,
    GROUP_BORDER,
} from './positions.placement'
import { MarkerType, type Edge, type Node } from '@xyflow/react'

export const lineZIndex = 1000
export const positionNodeZIndex = 2000
export const highlightedLineZIndex = 10000

// Nodes flagged hidden plus everything nested inside them.
export function hiddenNodeIds(nodes: Node[]): Set<string> {
    const flagged = new Set(
        nodes.flatMap((node) => (node.data.hidden === true ? [node.id] : []))
    )
    if (!flagged.size) return flagged
    const parents = new Map(nodes.map(({ id, parentId }) => [id, parentId]))
    const hidden = new Set<string>()
    for (const { id } of nodes) {
        const visited = new Set<string>()
        for (
            let current: string | undefined = id;
            current !== undefined && !visited.has(current);
            current = parents.get(current)
        ) {
            if (flagged.has(current)) {
                hidden.add(id)
                break
            }
            visited.add(current)
        }
    }
    return hidden
}

export interface Seat {
    userId: number | null
    username?: string
    discordId?: string
    image?: string | null
    name?: string
}

// Group membership map, skipping memberships that would create a cycle.
function groupParents(
    positions: Position[],
    byId: ReadonlyMap<number, Position>
): Map<number, number> {
    const parents = new Map<number, number>()
    for (const position of positions) {
        const parent = byId.get(position.parentGroupId!)
        if (
            position.parentGroupId === undefined ||
            !parent ||
            !isContainerType(parent.type)
        )
            continue
        let ancestor: number | undefined = parent.id
        const visited = new Set<number>()
        let cyclic = false
        while (ancestor !== undefined) {
            if (ancestor === position.id || visited.has(ancestor)) {
                cyclic = true
                break
            }
            visited.add(ancestor)
            ancestor = parents.get(ancestor)
        }
        if (cyclic) {
            console.warn(
                `Cannot nest position ${position.id} in group ${parent.id}: cyclic group membership.`
            )
            continue
        }
        parents.set(position.id, parent.id)
    }
    return parents
}

function seatsOf(
    position: Position,
    usersById: ReadonlyMap<number, UserProfile>
): Seat[] {
    const seatFor = (userId: number): Seat => {
        const user = usersById.get(userId)
        const discord = user?.discordUsers?.[0]
        return {
            userId,
            username: discord?.username,
            discordId: discord?.id,
            image: discord?.image,
            name: user
                ? [user.firstName?.trim(), user.lastName?.trim()]
                      .filter(Boolean)
                      .join(' ') ||
                  (discord?.username
                      ? `@${discord.username}`
                      : getUserDisplayName(user))
                : `Unknown user #${userId}`,
        }
    }
    return [
        ...position.userIds.map(seatFor),
        ...Array.from(
            {
                length: Math.max(
                    0,
                    (position.seats ?? 0) - position.userIds.length
                ),
            },
            () => ({ userId: null })
        ),
    ]
}

// The group's rendered box: offset of its body relative to its origin plus its size.
function groupGeometry(
    savedBounds: GroupBounds | undefined,
    children: Node[],
    bodyTop: number
): { boundsOffset: { x: number; y: number }; width: number; height: number } {
    const boundsOffset = {
        x: Math.min(
            savedBounds?.x ?? 0,
            ...children.map((child) => child.position.x - GROUP_BODY_INSET)
        ),
        y: Math.min(
            savedBounds?.y ?? 0,
            ...children.map((child) => child.position.y - bodyTop)
        ),
    }
    const width =
        Math.max(
            240,
            (savedBounds?.x ?? 0) + (savedBounds?.width ?? 0),
            ...children.map(
                (child) =>
                    child.position.x +
                    Number(child.style?.width ?? 240) +
                    GROUP_BODY_INSET
            )
        ) - boundsOffset.x
    const height =
        Math.max(
            140,
            (savedBounds?.y ?? 0) + (savedBounds?.height ?? 0),
            bodyTop + GROUP_BODY_INSET,
            ...children.map(
                (child) =>
                    child.position.y +
                    Number(child.style?.height ?? 88) +
                    GROUP_BODY_INSET
            )
        ) - boundsOffset.y
    return { boundsOffset, width, height }
}

export function positionsToGraph(
    allPositions: Position[],
    users: UserProfile[] = [],
    titleHeights: Readonly<Record<string, number>> = {},
    lines: Line[] = [],
    branchPoints: BranchPoint[] = [],
    roleMemberIds: ReadonlySet<number> = new Set()
): {
    nodes: Node[]
    edges: Edge[]
    coordinateOffsets: Map<string, { x: number; y: number }>
    groupBounds: Map<number, GroupBounds>
} {
    const positions = allPositions.filter(
        ({ type }) => type !== PositionTypes.ROLE_GROUP
    )
    const byId = new Map(positions.map((position) => [position.id, position]))
    const linesById = new Map(lines.map((line) => [line.id, line]))
    const usersById = new Map(users.map((user) => [user.id, user]))
    const parents = groupParents(positions, byId)
    const nodesById = new Map<number, Node>()
    const boundsOffsets = new Map<string, { x: number; y: number }>()
    const groupBounds = new Map<number, GroupBounds>()
    const makeNode = (position: Position): Node => {
        const existing = nodesById.get(position.id)
        if (existing) return existing
        const parentId = parents.get(position.id)
        const isGroup = isContainerType(position.type)
        const seats: Seat[] = isGroup ? [] : seatsOf(position, usersById)
        const titleHeight = Math.max(
            isGroup ? 44 : 50,
            titleHeights[String(position.id)] ?? 0
        )
        const headerHeight = isGroup
            ? titleHeight + GROUP_BORDER
            : titleHeight + seats.length * 36
        const children = isGroup
            ? positions
                  .filter((child) => parents.get(child.id) === position.id)
                  .map(makeNode)
            : []
        const savedBounds = isGroup ? position.groupBounds : undefined
        const bodyTop = headerHeight + GROUP_BODY_TOP_GAP
        const geometry = groupGeometry(savedBounds, children, bodyTop)
        const boundsOffset = geometry.boundsOffset
        boundsOffsets.set(String(position.id), boundsOffset)
        const nodeWidth = geometry.width
        const nodeHeight = isGroup ? geometry.height : headerHeight + 2
        if (isGroup)
            groupBounds.set(position.id, {
                ...boundsOffset,
                width: nodeWidth,
                height: nodeHeight,
            })
        const node: Node = {
            id: String(position.id),
            type: isGroup ? 'positionGroup' : 'positionSeats',
            className: 'nokey',
            position: {
                x: (position.coordinates?.x ?? 0) + boundsOffset.x,
                y: (position.coordinates?.y ?? 0) + boundsOffset.y,
            },
            ...(parentId !== undefined && {
                parentId: String(parentId),
            }),
            style: { width: nodeWidth, height: nodeHeight },
            ...(!isGroup && { zIndex: positionNodeZIndex }),
            data: {
                label: position.name,
                seats,
                headerHeight,
                type: position.type,
                hidden: position.hidden ?? false,
                roleLinked: roleMemberIds.has(position.id),
                roleName: allPositions.find(
                    ({ id }) => id === position.roleGroupId
                )?.name,
            },
            ariaLabel: `${position.name}, ${positionTypeLabels[position.type]}`,
        }
        nodesById.set(position.id, node)
        return node
    }
    const nodes: Node[] = []
    const appendNodes = (parentId?: number) => {
        for (const position of positions.filter(
            (item) => parents.get(item.id) === parentId
        )) {
            nodes.push(makeNode(position))
            appendNodes(position.id)
        }
    }
    appendNodes()
    const coordinateOffsets = new Map<string, { x: number; y: number }>()
    for (const node of nodes) {
        const offset = node.parentId
            ? boundsOffsets.get(node.parentId)
            : undefined
        const own = boundsOffsets.get(node.id)!
        coordinateOffsets.set(node.id, {
            x: own.x - (offset?.x ?? 0),
            y: own.y - (offset?.y ?? 0),
        })
        if (offset) {
            node.position = {
                x: node.position.x - offset.x,
                y: node.position.y - offset.y,
            }
        }
    }
    return {
        nodes,
        coordinateOffsets,
        groupBounds,
        edges: lines
            .map((line) => ({
                line,
                source: resolveLineSource(line, linesById),
                target: resolveLineTarget(line, lines),
            }))
            .filter(
                ({ source, target }) =>
                    source &&
                    target &&
                    byId.has(source.positionId) &&
                    byId.has(target.positionId)
            )
            .flatMap(({ line, source, target }) => {
                if (!source || !target) return []
                const start = line.points[0]
                const end = line.points.at(-1)
                const branch =
                    start.kind === 'branchpoint'
                        ? branchPoints.find((point) => point.id === start.id)
                        : undefined
                const targetBranch =
                    end?.kind === 'branchpoint'
                        ? branchPoints.find((point) => point.id === end.id)
                        : undefined
                return [
                    {
                        id: line.id,
                        source: String(source.positionId),
                        target: String(target.positionId),
                        sourceHandle: source.handle,
                        targetHandle: target.handle,
                        type: 'basic',
                        data: {
                            line,
                            ...(branch && {
                                branchSource: branch.coordinates,
                            }),
                            ...(targetBranch && {
                                branchTarget: targetBranch.coordinates,
                            }),
                        },
                        markerEnd:
                            end?.kind === 'branchpoint'
                                ? undefined
                                : { type: MarkerType.ArrowClosed },
                    },
                ]
            }),
    }
}
