'use client'

import { DropdownContext } from '../DropdownButton'
import { DropdownMenu } from '../DropdownMenu'
import { useSubmenuPosition } from '../dropdown.helpers'
import styles from './ListMenu.module.css'
import { Switch } from '@/components/common/switch/Switch'
import { cn } from '@/util'
import {
    createContext,
    useContext,
    useEffect,
    useId,
    useRef,
    useState,
    type ButtonHTMLAttributes,
    type Dispatch,
    type HTMLAttributes,
    type Key,
    type KeyboardEvent,
    type MouseEvent,
    type ReactNode,
    type SetStateAction,
} from 'react'
import { createPortal } from 'react-dom'
import { FaXmark } from 'react-icons/fa6'
import { FiCheck, FiChevronRight } from 'react-icons/fi'

/*
 * How To Use:
 *
 * The standard list menu: a column of rows with icons, checkmarks and
 * sub-menus. Put a DropdownMenuList inside a DropdownMenu.
 *
 * - DropdownMenuList: Column wrapper for rows. Only one sub-menu inside it
 *   is open at a time.
 * - DropdownMenuItem: A row. `onSelect` runs on click and closes the whole
 *   menu unless `keepOpen` is set. Supports `icon`, `checked`, `selected`,
 *   `clearable` and a nested `menu`. Inside a selection group, give it
 *   `type="radio" | "checkbox"` and a `value` instead of `checked`.
 * - DropdownMenuRadioGroup: Single choice. Its `type="radio"` items are
 *   checked when their value matches. Clicking the checked item clears it
 *   unless `required`. Closes the menu on pick unless `keepOpen`.
 * - DropdownMenuCheckboxGroup: Multi choice. Its `type="checkbox"` items
 *   add or remove their value. Stays open on pick.
 * - DropdownMenuOptions: A row that opens a single-choice sub-menu built
 *   from `options` (a radio group). Picking the checked option clears it
 *   unless `required`. The row is highlighted while a value is set, unless
 *   it equals `defaultValue`.
 * - DropdownMenuSwitch: A row with an on/off switch. Stays open on toggle.
 * - DropdownMenuSeparator: Thin divider between rows or groups.
 * - DropdownMenuEmpty: Muted message for empty menus.
 *
 *
 *
 * Example usage:
 *
 * <DropdownMenu>
 *     <DropdownMenuHeader title="Filter by" />
 *     <DropdownMenuList>
 *         <DropdownMenuItem checked={!tier} onSelect={() => setTier(undefined)}>
 *             All
 *         </DropdownMenuItem>
 *         <DropdownMenuOptions
 *             label="Tier"
 *             icon={<FaLayerGroup />}
 *             options={TIER_OPTIONS}
 *             getKey={(option) => option.value}
 *             getLabel={(option) => option.label}
 *             value={tier}
 *             onChange={(option) => setTier(option?.value)}
 *         />
 *         <DropdownMenuSeparator />
 *         <DropdownMenuRadioGroup required value={sort} onValueChange={setSort}>
 *             <DropdownMenuItem type="radio" value="name">Name</DropdownMenuItem>
 *             <DropdownMenuItem type="radio" value="date">Date</DropdownMenuItem>
 *         </DropdownMenuRadioGroup>
 *         <DropdownMenuCheckboxGroup value={states} onValueChange={setStates}>
 *             <DropdownMenuItem type="checkbox" value="CA">California</DropdownMenuItem>
 *         </DropdownMenuCheckboxGroup>
 *         <DropdownMenuSwitch
 *             label="Show Icons"
 *             icon={<FaRegImage />}
 *             checked={showIcons}
 *             onCheckedChange={setShowIcons}
 *         />
 *     </DropdownMenuList>
 * </DropdownMenu>
 *
 */

interface SubmenuGroupValue {
    openMenuId: string | null
    setOpenMenuId: Dispatch<SetStateAction<string | null>>
}

const SubmenuGroupContext = createContext<SubmenuGroupValue | null>(null)

type SelectionGroupValue =
    | {
          type: 'radio'
          value: Key | null | undefined
          required: boolean
          keepOpen: boolean
          select: (value: Key | undefined) => void
      }
    | {
          type: 'checkbox'
          value: readonly Key[]
          keepOpen: boolean
          select: (value: Key[]) => void
      }

const SelectionGroupContext = createContext<SelectionGroupValue | null>(null)

export interface DropdownMenuRadioGroupProps<V extends Key> {
    value: V | null | undefined
    onValueChange: (value: V | undefined) => void
    required?: boolean
    keepOpen?: boolean
    children: ReactNode
}

export function DropdownMenuRadioGroup<V extends Key>({
    value,
    onValueChange,
    required = false,
    keepOpen = false,
    children,
}: DropdownMenuRadioGroupProps<V>) {
    return (
        <SelectionGroupContext.Provider
            value={{
                type: 'radio',
                value,
                required,
                keepOpen,
                select: (next) => onValueChange(next as V | undefined),
            }}
        >
            {children}
        </SelectionGroupContext.Provider>
    )
}

export interface DropdownMenuCheckboxGroupProps<V extends Key> {
    value: readonly V[]
    onValueChange: (value: V[]) => void
    keepOpen?: boolean
    children: ReactNode
}

export function DropdownMenuCheckboxGroup<V extends Key>({
    value,
    onValueChange,
    keepOpen = true,
    children,
}: DropdownMenuCheckboxGroupProps<V>) {
    return (
        <SelectionGroupContext.Provider
            value={{
                type: 'checkbox',
                value,
                keepOpen,
                select: (next) => onValueChange(next as V[]),
            }}
        >
            {children}
        </SelectionGroupContext.Provider>
    )
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
    return <div role="separator" className={cn(styles.separator, className)} />
}

export function DropdownMenuList({
    className,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    const [openMenuId, setOpenMenuId] = useState<string | null>(null)

    return (
        <SubmenuGroupContext.Provider value={{ openMenuId, setOpenMenuId }}>
            <div className={cn(styles.list, className)} {...props} />
        </SubmenuGroupContext.Provider>
    )
}

export function DropdownMenuEmpty({
    className,
    ...props
}: HTMLAttributes<HTMLParagraphElement>) {
    return <p className={cn(styles.empty, className)} {...props} />
}

type DropdownMenuItemMenu =
    ReactNode | ((controls: { closeMenu: () => void }) => ReactNode)

export interface DropdownMenuItemProps extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'onSelect' | 'type' | 'value'
> {
    icon?: ReactNode
    selected?: boolean
    checked?: boolean
    onCheckedChange?: (
        checked: boolean,
        event: MouseEvent<HTMLButtonElement>
    ) => void
    onSelect?: () => void
    keepOpen?: boolean
    menu?: DropdownMenuItemMenu
    clearable?: boolean
    type?: 'radio' | 'checkbox'
    value?: Key
}

function CheckmarkTrailing({
    checked,
    clearable,
}: {
    checked?: boolean
    clearable: boolean
}) {
    return (
        <span
            className={cn(
                styles.trailing,
                clearable && checked && styles.clearable
            )}
            aria-hidden="true"
        >
            {checked && <FiCheck size={14} className={styles.checkIcon} />}
            {clearable && checked && (
                <FaXmark size={14} className={styles.clearIcon} />
            )}
        </span>
    )
}

function getItemClassName({
    icon,
    hasMenu,
    hasCheckmark,
    checked,
    selected,
    isOpen,
    className,
}: {
    icon: ReactNode
    hasMenu: boolean
    hasCheckmark: boolean
    checked?: boolean
    selected?: boolean
    isOpen: boolean
    className?: string
}) {
    return cn(
        styles.button,
        icon && styles.hasIcon,
        hasMenu && styles.hasMenu,
        (hasCheckmark || hasMenu) && styles.hasTrailing,
        checked && styles.checked,
        selected && styles.selected,
        checked && selected && styles.checkedSelected,
        isOpen && styles.menuOpen,
        className
    )
}

function resolveSelection(
    group: SelectionGroupValue | null,
    type: DropdownMenuItemProps['type'],
    value: Key | undefined
) {
    if (!group || group.type !== type || value === undefined) return null

    if (group.type === 'radio') {
        const checked = group.value === value
        return {
            checked,
            clearable: !group.required,
            keepOpen: group.keepOpen,
            role: 'menuitemradio' as const,
            select: () => {
                if (!checked) group.select(value)
                else if (!group.required) group.select(undefined)
            },
        }
    }

    const checked = group.value.includes(value)
    return {
        checked,
        clearable: true,
        keepOpen: group.keepOpen,
        role: 'menuitemcheckbox' as const,
        select: () =>
            group.select(
                checked
                    ? group.value.filter((item) => item !== value)
                    : [...group.value, value]
            ),
    }
}

function useItemSelection({
    type,
    value,
    checked,
    clearable,
    keepOpen,
}: Pick<
    DropdownMenuItemProps,
    'type' | 'value' | 'checked' | 'clearable' | 'keepOpen'
>) {
    const selection = resolveSelection(
        useContext(SelectionGroupContext),
        type,
        value
    )
    return {
        selection,
        checked: selection ? selection.checked : checked,
        clearable: clearable ?? selection?.clearable ?? true,
        keepOpen: keepOpen ?? selection?.keepOpen ?? false,
    }
}

export function DropdownMenuItem({
    icon,
    selected,
    checked: checkedProp,
    menu,
    clearable: clearableProp,
    keepOpen: keepOpenProp,
    type,
    value,
    className,
    children,
    onClick,
    onCheckedChange,
    onSelect,
    onKeyDown,
    ...props
}: DropdownMenuItemProps) {
    const { selection, checked, clearable, keepOpen } = useItemSelection({
        type,
        value,
        checked: checkedProp,
        clearable: clearableProp,
        keepOpen: keepOpenProp,
    })
    const hasCheckmark = checked !== undefined
    const hasMenu = menu !== undefined
    const menuGroup = useContext(SubmenuGroupContext)
    const dropdown = useContext(DropdownContext)
    const menuId = useId()
    const containerRef = useRef<HTMLDivElement>(null)
    const buttonRef = useRef<HTMLButtonElement>(null)
    const menuRef = useRef<HTMLDivElement>(null)
    const [closeTimer, setCloseTimer] =
        useState<ReturnType<typeof setTimeout>>()
    const [isLocallyOpen, setIsLocallyOpen] = useState(false)
    const isOpen = menuGroup ? menuGroup.openMenuId === menuId : isLocallyOpen
    const menuStyle = useSubmenuPosition(isOpen, buttonRef, menuRef)

    const setIsOpen = (open: boolean) => {
        if (menuGroup) {
            menuGroup.setOpenMenuId((currentMenuId) =>
                open ? menuId : currentMenuId === menuId ? null : currentMenuId
            )
            return
        }

        setIsLocallyOpen(open)
    }

    const cancelClose = () => {
        if (closeTimer) clearTimeout(closeTimer)
        setCloseTimer(undefined)
    }

    const openMenu = () => {
        cancelClose()
        setIsOpen(true)
    }

    const closeMenu = () => {
        cancelClose()
        setIsOpen(false)
    }

    const scheduleClose = () => {
        cancelClose()
        setCloseTimer(setTimeout(closeMenu, 180))
    }

    useEffect(() => {
        if (!isOpen) return

        const close = () => {
            if (closeTimer) clearTimeout(closeTimer)
            setCloseTimer(undefined)
            if (menuGroup) {
                menuGroup.setOpenMenuId((currentMenuId) =>
                    currentMenuId === menuId ? null : currentMenuId
                )
            } else {
                setIsLocallyOpen(false)
            }
        }

        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target as Node
            if (
                !containerRef.current?.contains(target) &&
                !menuRef.current?.contains(target)
            )
                close()
        }

        const handleDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key !== 'Escape' && event.key !== 'ArrowLeft') return

            event.preventDefault()
            close()
            buttonRef.current?.focus()
        }

        document.addEventListener('pointerdown', handlePointerDown)
        document.addEventListener('keydown', handleDocumentKeyDown)
        return () => {
            document.removeEventListener('pointerdown', handlePointerDown)
            document.removeEventListener('keydown', handleDocumentKeyDown)
        }
    }, [closeTimer, isOpen, menuGroup, menuId])

    const renderedMenu = typeof menu === 'function' ? menu({ closeMenu }) : menu

    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event)
        if (event.defaultPrevented) return

        if (hasCheckmark) onCheckedChange?.(!checked, event)
        if (hasMenu) return setIsOpen(!isOpen)

        selection?.select()
        onSelect?.()
        if ((onSelect || selection) && !keepOpen) dropdown?.close()
    }

    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || !hasMenu) return

        if (event.key === 'ArrowRight' || event.key === 'Enter') {
            event.preventDefault()
            openMenu()
            requestAnimationFrame(() => {
                menuRef.current
                    ?.querySelector<HTMLElement>(
                        '[role="menuitem"], button:not(:disabled)'
                    )
                    ?.focus()
            })
        } else if (event.key === 'ArrowLeft' || event.key === 'Escape') {
            event.preventDefault()
            closeMenu()
            buttonRef.current?.focus()
        }
    }

    return (
        <div
            ref={containerRef}
            className={styles.container}
            onMouseEnter={() => {
                if (hasMenu && window.matchMedia('(hover: hover)').matches)
                    openMenu()
            }}
            onMouseLeave={() => hasMenu && scheduleClose()}
        >
            <button
                ref={buttonRef}
                type="button"
                className={getItemClassName({
                    icon,
                    hasMenu,
                    hasCheckmark,
                    checked,
                    selected,
                    isOpen,
                    className,
                })}
                aria-pressed={selected}
                aria-current={!selection && checked ? 'true' : undefined}
                role={selection?.role}
                aria-checked={selection?.checked}
                aria-haspopup={hasMenu ? 'menu' : undefined}
                aria-expanded={hasMenu ? isOpen : undefined}
                onClick={handleClick}
                onKeyDown={handleKeyDown}
                {...props}
            >
                {icon && <span className={styles.icon}>{icon}</span>}
                <span className={styles.label}>{children}</span>
                {hasMenu ? (
                    <span
                        className={cn(styles.trailing, styles.menuChevron)}
                        aria-hidden="true"
                    >
                        <FiChevronRight size={14} />
                    </span>
                ) : (
                    hasCheckmark && (
                        <CheckmarkTrailing
                            checked={checked}
                            clearable={clearable}
                        />
                    )
                )}
            </button>
            {isOpen &&
                hasMenu &&
                createPortal(
                    <DropdownMenu
                        ref={menuRef}
                        role="menu"
                        data-dropdown-overlay-portal
                        className={styles.submenu}
                        style={{
                            ...menuStyle,
                            visibility: menuStyle ? 'visible' : 'hidden',
                        }}
                        onMouseEnter={cancelClose}
                        onMouseLeave={scheduleClose}
                        onWheel={(event) => event.stopPropagation()}
                    >
                        {renderedMenu}
                    </DropdownMenu>,
                    document.body
                )}
        </div>
    )
}

export interface DropdownMenuSwitchProps {
    label: string
    icon?: ReactNode
    checked: boolean
    onCheckedChange: (checked: boolean) => void
}

export function DropdownMenuSwitch({
    label,
    icon,
    checked,
    onCheckedChange,
}: DropdownMenuSwitchProps) {
    return (
        <label
            className={cn(
                styles.button,
                styles.switchRow,
                icon && styles.hasIcon
            )}
        >
            {icon && <span className={styles.icon}>{icon}</span>}
            <span className={styles.label}>{label}</span>
            <Switch
                checked={checked}
                onCheckedChange={onCheckedChange}
                ariaLabel={label}
            />
        </label>
    )
}

export interface DropdownMenuOptionsProps<T> {
    label: ReactNode
    icon?: ReactNode
    options: readonly T[]
    value: Key | null | undefined
    defaultValue?: Key
    onChange: (option: T | undefined) => void
    getKey: (option: T) => Key
    getLabel: (option: T) => ReactNode
    emptyMessage?: ReactNode
    required?: boolean
}

export function DropdownMenuOptions<T>({
    label,
    icon,
    options,
    value,
    defaultValue,
    onChange,
    getKey,
    getLabel,
    emptyMessage,
    required = false,
}: DropdownMenuOptionsProps<T>) {
    return (
        <DropdownMenuItem
            icon={icon}
            selected={value != null && value !== defaultValue}
            menu={
                <DropdownMenuList>
                    {emptyMessage && !options.length && (
                        <DropdownMenuEmpty>{emptyMessage}</DropdownMenuEmpty>
                    )}
                    <DropdownMenuRadioGroup
                        value={value}
                        required={required}
                        onValueChange={(key) =>
                            onChange(
                                options.find((option) => getKey(option) === key)
                            )
                        }
                    >
                        {options.map((option) => (
                            <DropdownMenuItem
                                key={getKey(option)}
                                type="radio"
                                value={getKey(option)}
                            >
                                {getLabel(option)}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuList>
            }
        >
            {label}
        </DropdownMenuItem>
    )
}
