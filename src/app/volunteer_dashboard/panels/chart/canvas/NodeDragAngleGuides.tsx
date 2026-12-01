'use client'

import type {
    BranchPoint,
    Line,
    LinePointData,
} from '../api/domain/chart.types'
import { AngleGuides } from './AngleGuides'
import styles from './LinePoint.module.css'
import { anchorHandleCoordinates } from './linePoints'
import { movingNodeIds, nodeDragAngleGuides } from './nodeDragAngles'
import { ViewportPortal, useReactFlow, type Node } from '@xyflow/react'

// Shows angle guides at the line points whose segment angles are being
// adjusted while a position or group node is dragged.
export function NodeDragAngleGuides({
    nodes,
    lines,
    branchPoints,
}: {
    nodes: Node[]
    lines: Line[]
    branchPoints: BranchPoint[]
}) {
    const { getInternalNode } = useReactFlow()
    const moving = movingNodeIds(nodes)
    if (!moving.size) return null
    const coordinatesOf = (point: LinePointData) =>
        point.kind === 'waypoint'
            ? point.coordinates
            : point.kind === 'branchpoint'
              ? branchPoints.find(({ id }) => id === point.id)?.coordinates
              : anchorHandleCoordinates(
                    getInternalNode(String(point.positionId)),
                    point.handle
                )
    const guides = nodeDragAngleGuides(
        lines,
        branchPoints,
        moving,
        coordinatesOf
    )
    if (!guides.vertices.length && !guides.snapLines.length) return null
    return (
        <ViewportPortal>
            <svg className={styles.selectedPointLayer} aria-hidden="true">
                <AngleGuides guides={guides} />
            </svg>
        </ViewportPortal>
    )
}
