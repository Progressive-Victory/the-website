import type { ChartDocument } from './chart.types'
import { PositionTypes } from './chart.types'
import { mergeChartWithPositions } from './chartDocument.operations'
import type { Position as ApiPosition } from 'pv-contracts/data'
import { describe, expect, it } from 'vitest'

const apiPosition = (
    id: number,
    type: PositionTypes = PositionTypes.POSITION
): ApiPosition => ({
    id,
    name: `Position ${id}`,
    childRelationships: [],
    userIds: [],
    type,
    seats: 1,
    permissions: [],
})

const document: ChartDocument = {
    version: 1,
    positions: [
        {
            id: 1,
            name: 'Position 1',
            coordinates: { x: 10, y: 20 },
            type: PositionTypes.POSITION,
            seats: 1,
            userIds: [],
            permissions: [],
            hidden: true,
        },
        {
            id: 2,
            name: 'Position 2',
            coordinates: { x: 30, y: 40 },
            type: PositionTypes.POSITION,
            seats: 1,
            userIds: [],
            permissions: [],
        },
    ],
    lines: [],
    branchPoints: [],
}

describe('mergeChartWithPositions', () => {
    it('keeps the hidden flag from the stored layout', () => {
        const merged = mergeChartWithPositions(document, [
            apiPosition(1),
            apiPosition(2),
        ])
        expect(merged.positions.find(({ id }) => id === 1)?.hidden).toBe(true)
        expect(
            merged.positions.find(({ id }) => id === 2)?.hidden
        ).toBeUndefined()
    })
})
