import styles from './page.module.css'
import { DropdownButton, DropdownOverlay } from '@/components/common/dropdown'
import { cn } from '@/util'
import { FiCheck, FiChevronDown } from 'react-icons/fi'

interface ChartFormFilterProps {
    /** Every form, in display order. */
    options: string[]
    /** Selected forms; empty means all forms. */
    selected: string[]
    onChange: (forms: string[]) => void
}

function chipLabel(selected: string[]) {
    if (selected.length === 0) return 'All forms'
    if (selected.length === 1) return selected[0]
    return `${selected.length} forms`
}

/** A chip next to Chart Options that picks which forms the panel's totals and chart include. */
export function ChartFormFilter({
    options,
    selected,
    onChange,
}: ChartFormFilterProps) {
    const active = selected.length > 0

    const toggle = (form: string) =>
        onChange(
            selected.includes(form)
                ? selected.filter((value) => value !== form)
                : [...selected, form]
        )

    return (
        <DropdownButton
            buttonVariant="plain"
            className={cn(
                styles.chartFormChip,
                !active && styles.chartFormChipAll
            )}
            aria-label={`Contribution forms: ${chipLabel(selected)}`}
            menu={({ closeDropdown }) => (
                <DropdownOverlay
                    className={styles.chartFormMenu}
                    label="Contribution Forms"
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
                    footerButtonLabel="Show all forms"
                    footerButtonDisabled={!active}
                    footerButtonOnClick={() => onChange([])}
                />
            )}
        >
            <span className={styles.chartFormChipLabel}>
                {chipLabel(selected)}
            </span>
            <FiChevronDown size={12} aria-hidden="true" />
        </DropdownButton>
    )
}
