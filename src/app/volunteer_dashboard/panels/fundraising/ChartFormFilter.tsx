import styles from './page.module.css'
import { DropdownButton, DropdownOverlay } from '@/components/common/dropdown'
import overlayStyles from '@/components/common/dropdown/DropdownOverlay.module.css'
import { cn } from '@/util'
import { FaPlus } from 'react-icons/fa'
import { FiCheck, FiX } from 'react-icons/fi'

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
                        <DropdownOverlay
                            className={styles.chartFormMenu}
                            header={
                                <>
                                    <span className={overlayStyles.title}>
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
                                            className={
                                                overlayStyles.closeButton
                                            }
                                            onClick={closeDropdown}
                                            aria-label="Close overlay"
                                        >
                                            <FiX size={16} aria-hidden="true" />
                                        </button>
                                    </span>
                                </>
                            }
                            onClose={closeDropdown}
                            bodyClassName={styles.chartFormMenuBody}
                            body={
                                <ul className={styles.chartFormList}>
                                    {options.map((form) => {
                                        const checked = selected.includes(form)
                                        return (
                                            <li key={form}>
                                                <button
                                                    type="button"
                                                    role="menuitemcheckbox"
                                                    aria-checked={checked}
                                                    className={cn(
                                                        styles.chartFormOption,
                                                        checked &&
                                                            styles.chartFormOptionChecked
                                                    )}
                                                    onClick={() => toggle(form)}
                                                >
                                                    <span>{form}</span>
                                                    {checked && (
                                                        <FiCheck
                                                            size={14}
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </button>
                                            </li>
                                        )
                                    })}
                                </ul>
                            }
                        />
                    )}
                >
                    {!hasSelection && 'Filter By'}
                    <FaPlus size={10} aria-hidden="true" />
                </DropdownButton>
            )}
        </div>
    )
}
