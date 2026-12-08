'use client'

import { DropdownContext } from './DropdownButton'
import styles from './DropdownMenu.module.css'
import {
    useDropdownPosition,
    useFitToViewport,
    type DropdownMenuAlign,
    type DropdownMenuNarrowLayoutMode,
} from './dropdown.helpers'
import { cn } from '@/util'
import {
    forwardRef,
    useContext,
    useRef,
    type ButtonHTMLAttributes,
    type HTMLAttributes,
    type MouseEvent,
    type ReactNode,
} from 'react'
import { FiX } from 'react-icons/fi'

/*
 * How To Use:
 *
 * DropdownMenu is the floating container that opens from a DropdownButton.
 * It handles positioning. Its children are laid out top to bottom: an
 * optional DropdownMenuHeader, one menu type, then an optional
 * DropdownMenuFooter.
 *
 *
 *
 * DropdownMenuProps:
 * - onClose: Called by the header's close button and by items/footer buttons
 *   after a choice. Defaults to closing the surrounding DropdownButton.
 * - align: 'auto' | 'start' | 'end' horizontal alignment to the trigger.
 * - narrowLayoutMode: 'container' | 'trigger' | 'flow' sizing on narrow screens.
 * - fitToViewport: Shift the menu up and cap its height to stay on screen.
 *
 *
 * Header slot:
 *     - DropdownMenuHeader: `title` on the left and a close button on the
 *       right. Children go before the close button (e.g. a Clear button).
 *
 * Menu types (menu_types/):
 *     - DropdownMenuList (+ Item, Options, Empty): The standard list menu.
 *     - DropdownMenuCustom (+ Field): Any other content, with the standard
 *       spacing.
 *     - DropdownMenuDateRange: Presets + calendar, with its own footer.
 *
 * Footer slot:
 *     - DropdownMenuFooter: Bar below the content, right-aligned.
 *     - DropdownMenuFooterButton: The primary action. `onSelect` runs on
 *       click and closes the menu unless `keepOpen` is set.
 *
 *
 *
 * Example usage:
 *
 * <DropdownButton
 *     label="Office"
 *     menu={
 *         <DropdownMenu>
 *             <DropdownMenuHeader title="Select Office" />
 *             <DropdownMenuList>
 *                 <DropdownMenuItem onSelect={() => setOffice('Mayor')}>
 *                     Mayor
 *                 </DropdownMenuItem>
 *             </DropdownMenuList>
 *             <DropdownMenuFooter>
 *                 <DropdownMenuFooterButton disabled={!draft} onSelect={save}>
 *                     Confirm
 *                 </DropdownMenuFooterButton>
 *             </DropdownMenuFooter>
 *         </DropdownMenu>
 *     }
 * />
 *
 */

export interface DropdownMenuProps extends HTMLAttributes<HTMLDivElement> {
    onClose?: () => void
    narrowLayoutMode?: DropdownMenuNarrowLayoutMode
    align?: DropdownMenuAlign
    fitToViewport?: boolean
}

export const DropdownMenu = forwardRef<HTMLDivElement, DropdownMenuProps>(
    function DropdownMenu(
        {
            onClose,
            narrowLayoutMode = 'container',
            align = 'auto',
            fitToViewport = false,
            className,
            style,
            children,
            ...props
        },
        ref
    ) {
        const localRef = useRef<HTMLDivElement | null>(null)
        const dropdown = useContext(DropdownContext)
        const close = onClose ?? dropdown?.close
        const positionStyle = useDropdownPosition({
            overlayRef: localRef,
            narrowLayoutMode,
            align,
        })
        const viewportFitStyle = useFitToViewport(
            localRef,
            fitToViewport,
            narrowLayoutMode
        )

        return (
            <div
                ref={(node) => {
                    localRef.current = node
                    if (typeof ref === 'function') {
                        ref(node)
                    } else if (ref) {
                        ref.current = node
                    }
                }}
                className={cn(
                    styles.shell,
                    align === 'start' && styles.alignStart,
                    className
                )}
                style={{ ...positionStyle, ...viewportFitStyle, ...style }}
                {...props}
            >
                <DropdownContext.Provider value={close ? { close } : null}>
                    {children}
                </DropdownContext.Provider>
            </div>
        )
    }
)

export function DropdownMenuHeader({
    title,
    children,
    className,
}: {
    title?: ReactNode
    children?: ReactNode
    className?: string
}) {
    const dropdown = useContext(DropdownContext)

    return (
        <div className={cn(styles.header, className)}>
            {title != null && <span className={styles.title}>{title}</span>}
            <span className={styles.headerActions}>
                {children}
                <button
                    type="button"
                    className={styles.closeButton}
                    onClick={dropdown?.close}
                    aria-label="Close overlay"
                >
                    <FiX size={16} aria-hidden="true" />
                </button>
            </span>
        </div>
    )
}

export function DropdownMenuFooter({
    className,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    return <div className={cn(styles.footer, className)} {...props} />
}

export interface DropdownMenuFooterButtonProps extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'onSelect'
> {
    onSelect?: () => void
    keepOpen?: boolean
}

export function DropdownMenuFooterButton({
    onSelect,
    keepOpen = false,
    onClick,
    className,
    ...props
}: DropdownMenuFooterButtonProps) {
    const dropdown = useContext(DropdownContext)

    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event)
        if (event.defaultPrevented) return

        onSelect?.()
        if (onSelect && !keepOpen) dropdown?.close()
    }

    return (
        <button
            type="button"
            className={cn(styles.footerButton, className)}
            onClick={handleClick}
            {...props}
        />
    )
}
