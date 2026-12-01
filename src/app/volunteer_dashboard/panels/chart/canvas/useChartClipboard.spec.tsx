import type { Position } from '../api/domain/chart.types'
import { PositionTypes } from '../api/domain/chart.types'
import { useChartClipboard } from './useChartClipboard'
import { act, renderHook } from '@testing-library/react'
import type { Node } from '@xyflow/react'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'

const position = (overrides: Partial<Position> & { id: number }): Position => ({
    name: `Position ${overrides.id}`,
    coordinates: { x: 0, y: 0 },
    type: PositionTypes.POSITION,
    seats: 1,
    userIds: [],
    permissions: [],
    ...overrides,
})

const node = (id: number, selected: boolean): Node => ({
    id: String(id),
    position: { x: id * 10, y: id * 20 },
    data: {},
    selected,
})

function renderClipboard(positions: Position[], nodes: Node[]) {
    return renderHook(() =>
        useChartClipboard({
            positions,
            lines: [],
            branchPoints: [],
            nodes,
            coordinateOffsets: new Map(),
            groupBounds: new Map(),
            isEditing: true,
            disabled: false,
            flowReady: true,
            flowRef: createRef(),
            containerRef: createRef(),
            mousePosition: createRef(),
            selectPastedNodes: vi.fn(),
            clearNodeSelection: vi.fn(),
            clearSelectedEdges: vi.fn(),
        })
    )
}

describe('useChartClipboard', () => {
    it('copies a selection when a role group has no chart node', () => {
        const positions = [
            position({ id: 1 }),
            position({
                id: 2,
                type: PositionTypes.ROLE_GROUP,
                coordinates: undefined,
            }),
        ]
        const alert = vi
            .spyOn(window, 'alert')
            .mockImplementation(() => undefined)
        const { result } = renderClipboard(positions, [node(1, true)])

        act(() => result.current.clipboardAction('copy'))

        expect(alert).not.toHaveBeenCalled()
        expect(result.current.clipboard?.positions).toEqual([
            expect.objectContaining({ id: 1, coordinates: { x: 10, y: 20 } }),
        ])
        alert.mockRestore()
    })
})
