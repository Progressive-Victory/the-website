import type { BranchPoint, Line } from '../api/domain/chart.types'
import { linePointNodeType } from './linePointNodes'
import { movingNodeIds, nodeDragAngleGuides } from './nodeDragAngles'
import type { Node } from '@xyflow/react'
import { describe, expect, it } from 'vitest'

const node = (
    id: string,
    overrides: Partial<Pick<Node, 'parentId' | 'dragging' | 'type'>> = {}
) => ({ id, ...overrides })

const lines: Line[] = [
    {
        id: 'line-1',
        points: [
            {
                id: 'anchor-1',
                kind: 'anchorpoint',
                positionId: 1,
                handle: 'bottom',
            },
            {
                id: 'waypoint-1',
                kind: 'waypoint',
                coordinates: { x: 50, y: 50 },
            },
            {
                id: 'anchor-2',
                kind: 'anchorpoint',
                positionId: 2,
                handle: 'top',
            },
        ],
    },
]

const branchPoints: BranchPoint[] = []

const anchors: Record<string, { x: number; y: number }> = {
    'anchor-1': { x: 0, y: 0 },
    'anchor-2': { x: 100, y: 100 },
}

const coordinatesOf = (point: Line['points'][number]) =>
    point.kind === 'waypoint'
        ? point.coordinates
        : point.kind === 'anchorpoint'
          ? anchors[point.id]
          : undefined

describe('movingNodeIds', () => {
    it('includes dragged nodes and their nested children', () => {
        const moving = movingNodeIds([
            node('1', { dragging: true, type: 'positionGroup' }),
            node('2', { parentId: '1' }),
            node('3', { parentId: '2' }),
            node('4'),
        ])
        expect([...moving].sort()).toEqual(['1', '2', '3'])
    })

    it('ignores dragged line point nodes', () => {
        const moving = movingNodeIds([
            node('linepoint:waypoint-1', {
                dragging: true,
                type: linePointNodeType,
            }),
            node('1'),
        ])
        expect(moving.size).toBe(0)
    })
})

describe('nodeDragAngleGuides', () => {
    it('shows guides for anchors on the dragged node', () => {
        const guides = nodeDragAngleGuides(
            lines,
            branchPoints,
            new Set(['1']),
            coordinatesOf
        )
        expect(guides.vertices[0]?.center).toEqual({ x: 0, y: 0 })
        expect(guides.vertices.length).toBeGreaterThan(1)
    })

    it('marks 45-degree segments as snapped', () => {
        const guides = nodeDragAngleGuides(
            lines,
            branchPoints,
            new Set(['1']),
            coordinatesOf
        )
        expect(guides.snapLines).toEqual([
            [
                { x: 50, y: 50 },
                { x: 0, y: 0 },
            ],
        ])
    })

    it('shows no guides when every connected point moves together', () => {
        const carried: Line[] = [
            {
                id: 'line-1',
                points: [
                    {
                        id: 'anchor-1',
                        kind: 'anchorpoint',
                        positionId: 1,
                        handle: 'bottom',
                    },
                    {
                        id: 'waypoint-1',
                        kind: 'waypoint',
                        coordinates: { x: 50, y: 50 },
                        parentGroupId: 9,
                    },
                ],
            },
        ]
        const guides = nodeDragAngleGuides(
            carried,
            branchPoints,
            new Set(['1', '9']),
            coordinatesOf
        )
        expect(guides.vertices).toEqual([])
        expect(guides.snapLines).toEqual([])
    })

    it('shows guides for points carried by a dragged group', () => {
        const carried: Line[] = [
            {
                id: 'line-1',
                points: [
                    {
                        id: 'anchor-1',
                        kind: 'anchorpoint',
                        positionId: 1,
                        handle: 'bottom',
                    },
                    {
                        id: 'waypoint-1',
                        kind: 'waypoint',
                        coordinates: { x: 50, y: 50 },
                        parentGroupId: 9,
                    },
                ],
            },
        ]
        const guides = nodeDragAngleGuides(
            carried,
            branchPoints,
            new Set(['9']),
            coordinatesOf
        )
        expect(guides.vertices[0]?.center).toEqual({ x: 50, y: 50 })
    })
})
