import styles from './ChartFormFilter.module.css'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuItem,
    DropdownMenuList,
} from '@/components/common/dropdown'
import menuStyles from '@/components/common/dropdown/DropdownMenu.module.css'
import { cn } from '@/util'
import { FaPlus } from 'react-icons/fa'
import { FiX } from 'react-icons/fi'

interface ChartFormFilterProps {
    /** Every form, in display order. */
    options: string[]
    /** Selected forms; empty means all forms. */
    selected: string[]
    onChange: (forms: string[]) => void
}

/**
 * Next to Chart Options: one removable tag per selected form, then a
 * "Filter By" button that opens the form checklist. The selection filters
 * the panel's totals and chart.
 */
export function ChartFormFilter({
    options,
    selected,
    onChange,
}: ChartFormFilterProps) {
    const toggle = (form: string) =>
        onChange(
            selected.includes(form)
                ? selected.filter((value) => value !== form)
                : [...selected, form]
        )

    const hasSelection = selected.length > 0

    return (
        <div className={styles.formFilter}>
            {selected.map((form) => (
                <button
                    key={form}
                    type="button"
                    className={styles.chartFormChip}
                    onClick={() => toggle(form)}
                    aria-label={`Remove form filter: ${form}`}
                    title={form}
                >
                    <span className={styles.chartFormChipLabel}>{form}</span>
                    <FiX size={12} aria-hidden="true" />
                </button>
            ))}
            {options.length > 0 && (
                <DropdownButton
                    buttonVariant="plain"
                    className={cn(
                        styles.chartFormChip,
                        styles.chartFormChipAll,
                        hasSelection && styles.chartFormAddRound
                    )}
                    aria-label={hasSelection ? 'Add form filter' : undefined}
                    menu={({ closeDropdown }) => (
                        <DropdownMenu
                            className={styles.chartFormMenu}
                            header={
                                <>
                                    <span className={menuStyles.title}>
                                        Contribution Forms
                                    </span>
                                    <span
                                        className={styles.chartFormMenuActions}
                                    >
                                        {selected.length > 0 && (
                                            <button
                                                type="button"
                                                className={
                                                    styles.chartFormClear
                                                }
                                                onClick={() => onChange([])}
                                            >
                                                Clear
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            className={menuStyles.closeButton}
                                            onClick={closeDropdown}
                                            aria-label="Close overlay"
                                        >
                                            <FiX size={16} aria-hidden="true" />
                                        </button>
                                    </span>
                                </>
                            }
                            onClose={closeDropdown}
                        >
                            <DropdownMenuList className={styles.chartFormList}>
                                {options.map((form) => (
                                    <DropdownMenuItem
                                        key={form}
                                        role="menuitemcheckbox"
                                        aria-checked={selected.includes(form)}
                                        checked={selected.includes(form)}
                                        keepOpen
                                        onSelect={() => toggle(form)}
                                    >
                                        {form}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuList>
                        </DropdownMenu>
                    )}
                >
                    {!hasSelection && 'Filter By'}
                    <FaPlus size={10} aria-hidden="true" />
                </DropdownButton>
            )}
        </div>
    )
}
