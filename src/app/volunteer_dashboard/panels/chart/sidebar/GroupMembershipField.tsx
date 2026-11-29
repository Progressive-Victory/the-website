import { PositionTypes, type Position } from '../api/domain/chart.types'
import {
    absoluteCoordinates,
    groupsAt,
    reparentPosition,
} from '../api/domain/chartDocument.operations'
import { canSetParentGroup } from '../canvas/positions.connections'
import { DropdownRow } from '@/components/common/list'

const getParentGroup = (form: Position) => form.parentGroupId ?? ''

export function GroupMembershipField({
    positions,
    position,
}: {
    positions: Position[]
    position: Position
}) {
    const overlapping = new Set(
        groupsAt(positions, absoluteCoordinates(positions, position)).map(
            ({ id }) => id
        )
    )
    return (
        <DropdownRow
            label="Parent group"
            getter={getParentGroup}
            setter={(form: Position, value) =>
                reparentPosition(
                    positions,
                    form,
                    value === '' ? undefined : Number(value)
                )
            }
            options={[
                { value: '', label: 'None' },
                ...positions
                    .filter(
                        (item) =>
                            item.type === PositionTypes.GROUP &&
                            (overlapping.has(item.id) ||
                                item.id === position.parentGroupId) &&
                            canSetParentGroup(positions, position.id, item.id)
                    )
                    .map((item) => ({ value: item.id, label: item.name })),
            ]}
        />
    )
}
