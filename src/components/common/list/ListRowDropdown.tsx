import styles from './ListRow.module.css'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuHeader,
    DropdownMenuItem,
    DropdownMenuList,
    DropdownMenuRadioGroup,
} from '@/components/common/dropdown'

export interface ListRowOption {
    value: string | number
    label: string
}

interface DropdownEditorProps {
    value?: string | number | null
    options: ListRowOption[]
    placeholder?: string
    onValueChange?: (value: string | number) => void
}

export function DropdownEditor({
    value,
    options,
    placeholder = 'Select',
    onValueChange,
}: DropdownEditorProps) {
    const selected = options.find((option) => option.value === value)

    return (
        <DropdownButton
            label={selected?.label ?? placeholder}
            className={styles.dropdownTrigger}
            menu={
                <DropdownMenu
                    narrowLayoutMode="trigger"
                    className={styles.dropdownOverlay}
                >
                    <DropdownMenuHeader title={placeholder} />
                    <DropdownMenuList className={styles.dropdownOptions}>
                        <DropdownMenuRadioGroup
                            value={value}
                            required
                            onValueChange={(next) => {
                                if (next !== undefined) onValueChange?.(next)
                            }}
                        >
                            {options.map((option) => (
                                <DropdownMenuItem
                                    key={option.value}
                                    type="radio"
                                    value={option.value}
                                >
                                    {option.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuList>
                </DropdownMenu>
            }
        />
    )
}
