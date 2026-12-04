import { hiddenNodeIds } from './positionsToGraph'
import type { Node } from '@xyflow/react'
import { describe, expect, it } from 'vitest'

const node = (
    id: string,
    data: Record<string, unknown> = {},
    parentId?: string
): Node => ({ id, position: { x: 0, y: 0 }, data, parentId })

describe('hiddenNodeIds', () => {
    it('includes flagged nodes and everything nested inside them', () => {
        const hidden = hiddenNodeIds([
            node('group', { hidden: true }),
            node('child', {}, 'group'),
            node('grandchild', {}, 'child'),
            node('other', { hidden: false }),
        ])
        expect([...hidden].sort()).toEqual(['child', 'grandchild', 'group'])
    })

    it('returns an empty set when nothing is flagged', () => {
        expect(hiddenNodeIds([node('a'), node('b', {}, 'a')]).size).toBe(0)
    })
})
