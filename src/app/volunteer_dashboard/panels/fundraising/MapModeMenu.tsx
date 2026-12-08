import styles from './page.module.css'
import type { MemberStatusFilter } from '@/app/state_map/useMemberCounts'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuItem,
    DropdownMenuList,
} from '@/components/common'

/** What the donor map card shows. */
export type MapView =
    { mode: 'donors' } | { mode: 'members'; status: MemberStatusFilter }

const sameView = (a: MapView, b: MapView) =>
    a.mode === b.mode &&
    (a.mode === 'donors' || a.status === (b as typeof a).status)

const VIEW_OPTIONS: { view: MapView; label: string }[] = [
    { view: { mode: 'donors' }, label: 'Donors' },
    { view: { mode: 'members', status: 'active' }, label: 'State Refcodes' },
]

/**
 * "Map Options" for the donor map card:
 * Donors, or active recurring pvmember donations by State Refcode.
 */
export function MapModeMenu({
    view,
    onChange,
}: {
    view: MapView
    onChange: (view: MapView) => void
}) {
    return (
        <div className={styles.chartOptionsControl}>
            <DropdownButton
                type="button"
                label="Map Options"
                buttonVariant="minimal"
                menu={
                    <DropdownMenu
                        className={styles.chartFormMenu}
                        label="Map Shows"
                    >
                        <DropdownMenuList>
                            {VIEW_OPTIONS.map((option) => (
                                <DropdownMenuItem
                                    key={option.label}
                                    checked={sameView(option.view, view)}
                                    onSelect={() => onChange(option.view)}
                                >
                                    {option.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuList>
                    </DropdownMenu>
                }
            />
        </div>
    )
}
