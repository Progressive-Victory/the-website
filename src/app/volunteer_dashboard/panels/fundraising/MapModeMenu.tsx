import styles from './page.module.css'
import type { MemberStatusFilter } from '@/app/state_map/useMemberCounts'
import { DropdownButton, DropdownOverlay } from '@/components/common'
import { cn } from '@/util'
import { FiCheck } from 'react-icons/fi'

/** What the donor map card shows. */
export type MapView =
    { mode: 'donors' } | { mode: 'members'; status: MemberStatusFilter }

const sameView = (a: MapView, b: MapView) =>
    a.mode === b.mode &&
    (a.mode === 'donors' || a.status === (b as typeof a).status)

function ViewOption({
    view,
    current,
    label,
    onPick,
}: {
    view: MapView
    current: MapView
    label: string
    onPick: (view: MapView) => void
}) {
    const checked = sameView(view, current)
    return (
        <li>
            <button
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                className={cn(
                    styles.chartFormOption,
                    checked && styles.chartFormOptionChecked
                )}
                onClick={() => onPick(view)}
            >
                <span>{label}</span>
                {checked && <FiCheck size={14} aria-hidden="true" />}
            </button>
        </li>
    )
}

/**
 * "Map Options" for the donor map card, in the form filter's menu style:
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
                menu={({ closeDropdown }) => {
                    const pick = (next: MapView) => {
                        onChange(next)
                        closeDropdown()
                    }
                    return (
                        <DropdownOverlay
                            className={styles.chartFormMenu}
                            label="Map Shows"
                            onClose={closeDropdown}
                            bodyClassName={styles.chartFormMenuBody}
                            body={
                                <ul className={styles.chartFormList}>
                                    <ViewOption
                                        view={{ mode: 'donors' }}
                                        current={view}
                                        label="Donors"
                                        onPick={pick}
                                    />
                                    <ViewOption
                                        view={{
                                            mode: 'members',
                                            status: 'active',
                                        }}
                                        current={view}
                                        label="State Refcodes"
                                        onPick={pick}
                                    />
                                </ul>
                            }
                        />
                    )
                }}
            />
        </div>
    )
}
