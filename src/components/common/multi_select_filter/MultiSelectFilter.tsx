import styles from './MultiSelectFilter.module.css'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuHeader,
    DropdownMenuItem,
    DropdownMenuList,
} from '@/components/common/dropdown'
import { cn } from '@/util'
import { FaPlus } from 'react-icons/fa'
import { FiX } from 'react-icons/fi'

/*
 * How To Use:
 *
 * MultiSelectFilter shows one removable chip per selected value, then a
 * "Filter By" button that opens a checklist of every option. With values
 * selected, the button shrinks to a round + next to the chips. It hides the
 * button when there's nothing to pick.
 *
 *
 *
 * MultiSelectFilterProps:
 * - title: Heading of the checklist, e.g. "Contribution Forms".
 * - options: Every value, in display order.
 * - selected: Selected values; empty usually means "all".
 * - onChange: Called with the new selection (chip removed, item toggled, or
 *             cleared from the checklist header).
 * - triggerLabel: Text on the button while nothing is selected.
 *
 *
 *
 * Example usage:
 *
 * <MultiSelectFilter
 *     title="Contribution Forms"
 *     options={formOptions}
 *     selected={selectedForms}
 *     onChange={setSelectedForms}
 * />
 *
 */

export interface MultiSelectFilterProps {
    title: string
    options: string[]
    selected: string[]
    onChange: (selected: string[]) => void
    triggerLabel?: string
}

export function MultiSelectFilter({
    title,
    options,
    selected,
    onChange,
    triggerLabel = 'Filter By',
}: MultiSelectFilterProps) {
    const toggle = (value: string) =>
        onChange(
            selected.includes(value)
                ? selected.filter((item) => item !== value)
                : [...selected, value]
        )

    const hasSelection = selected.length > 0

    return (
        <div className={styles.container}>
            {selected.map((value) => (
                <button
                    key={value}
                    type="button"
                    className={styles.chip}
                    onClick={() => toggle(value)}
                    aria-label={`Remove filter: ${value}`}
                    title={value}
                >
                    <span className={styles.chipLabel}>{value}</span>
                    <FiX size={12} aria-hidden="true" />
                </button>
            ))}
            {options.length > 0 && (
                <DropdownButton
                    buttonVariant="plain"
                    className={cn(
                        styles.chip,
                        styles.chipTrigger,
                        hasSelection && styles.chipTriggerRound
                    )}
                    aria-label={hasSelection ? 'Add filter' : undefined}
                    menu={({ closeDropdown }) => (
                        <DropdownMenu
                            className={styles.menu}
                            onClose={closeDropdown}
                        >
                            <DropdownMenuHeader title={title}>
                                {hasSelection && (
                                    <button
                                        type="button"
                                        className={styles.clearButton}
                                        onClick={() => onChange([])}
                                    >
                                        Clear
                                    </button>
                                )}
                            </DropdownMenuHeader>
                            <DropdownMenuList className={styles.list}>
                                {options.map((value) => (
                                    <DropdownMenuItem
                                        key={value}
                                        role="menuitemcheckbox"
                                        aria-checked={selected.includes(value)}
                                        checked={selected.includes(value)}
                                        keepOpen
                                        onSelect={() => toggle(value)}
                                    >
                                        {value}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuList>
                        </DropdownMenu>
                    )}
                >
                    {!hasSelection && triggerLabel}
                    <FaPlus size={10} aria-hidden="true" />
                </DropdownButton>
            )}
        </div>
    )
}
