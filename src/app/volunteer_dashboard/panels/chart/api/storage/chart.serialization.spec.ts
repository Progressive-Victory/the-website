import type { ChartDocument } from '../domain/chart.types'
import { PositionTypes } from '../domain/chart.types'
import { fromApiChartDocument, toApiChartDocument } from './chart.serialization'
import { validateStoredChartDocument } from './chart.validation'
import { describe, expect, it } from 'vitest'

const document: ChartDocument = {
    version: 1,
    positions: [
        {
            id: 1,
            name: 'Group',
            coordinates: { x: 0, y: 0 },
            type: PositionTypes.POSITION_GROUP,
            seats: null,
            userIds: [],
            permissions: [],
            groupBounds: { x: -10, y: -10, width: 100, height: 100 },
        },
        {
            id: 2,
            name: 'Member',
            coordinates: { x: 5, y: 5 },
            type: PositionTypes.POSITION,
            seats: 1,
            userIds: [],
            permissions: [],
            parentGroupId: 1,
        },
    ],
    lines: [
        {
            id: 'line-1',
            points: [
                {
                    id: 'anchor-1',
                    kind: 'anchorpoint',
                    positionId: 2,
                    handle: 'bottom',
                },
                {
                    id: 'waypoint-1',
                    kind: 'waypoint',
                    coordinates: { x: 20, y: 30 },
                    parentGroupId: 1,
                },
                { id: 'branch-1', kind: 'branchpoint' },
                {
                    id: 'anchor-2',
                    kind: 'anchorpoint',
                    positionId: 1,
                    handle: 'top',
                },
            ],
        },
    ],
    branchPoints: [
        { id: 'branch-1', coordinates: { x: 40, y: 50 }, parentGroupId: 1 },
    ],
}

describe('chart serialization', () => {
    it('moves line point group membership into groupLinePoints', () => {
        const api = toApiChartDocument(document)
        expect(api.positions[0]).toMatchObject({
            id: 1,
            hidden: false,
            groupLinePoints: [
                {
                    id: 'waypoint-1',
                    kind: 'waypoint',
                    coordinates: { x: 20, y: 30 },
                },
                { id: 'branch-1', kind: 'branchpoint' },
            ],
        })
        expect(api.positions[1]?.groupLinePoints).toEqual([])
        expect(api.lines[0]?.points[1]).not.toHaveProperty('parentGroupId')
        expect(api.branchPoints[0]).not.toHaveProperty('parentGroupId')
    })

    it('round-trips parentGroupId through the API format', () => {
        const stored = validateStoredChartDocument(
            JSON.parse(JSON.stringify(toApiChartDocument(document)))
        )
        expect(fromApiChartDocument(stored)).toEqual({
            ...document,
            positions: document.positions.map((position) => ({
                ...position,
                hidden: false,
            })),
        })
    })

    it('keeps parentGroupId from legacy documents without groupLinePoints', () => {
        const stored = validateStoredChartDocument(
            JSON.parse(JSON.stringify(document))
        )
        const restored = fromApiChartDocument(stored)
        expect(restored.lines[0]?.points[1]).toMatchObject({
            parentGroupId: 1,
        })
        expect(restored.branchPoints[0]?.parentGroupId).toBe(1)
    })
})
