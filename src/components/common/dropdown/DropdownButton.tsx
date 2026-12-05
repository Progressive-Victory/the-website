'use client'

import styles from './DropdownButton.module.css'
import {
    forwardRef,
    useEffect,
    useRef,
    useState,
    type MouseEvent as ReactMouseEvent,
} from 'react'
import { FaEllipsisVertical } from 'react-icons/fa6'
import { FiChevronDown } from 'react-icons/fi'
import { IoClose } from 'react-icons/io5'

/*
 * How To Use:
 *
 * This component is a standardized button trigger for our dropdown menus.
 * It has predefined styling and functionality options built in as defaults
 * as well as avenues to customize said style and function.
 *
 * For best results use DropdownButton in conjunction with the DropdownOverlay.
 *
 *
 *
 * DropdownButtonProps:
 * - label: The text label for the button.
 * - buttonVariant: Predefined style variant for button.
 * - className: Additional CSS class applied to the <button> element.
 * - menu: The dropdown menu content, this is where you put DropdownOverlay.
 *
 *
 * ButtonVariants:
 *     - 'long': Shows button label with an animating chevron icon on the right.
 *     - 'short': No label shown, only an Ellipsis Icon
 *     - 'icon': No label shown, only a custom Icon
 *     - 'minimal': Shows button label only.
 *     - 'plain': No predefined styling, you must provide your own styling via className.
 *
 *
 *
 * Example usage:
 *
 * import { DropdownButton } from '@/components/common'
 *
 *
 * <DropdownButton
 *     label="Example"
 *     buttonVariant="long"
 *     menu={ <DropdownOverlay> }
 * />
 *
 */

export type DropdownButtonVariant =
    'long' | 'short' | 'minimal' | 'icon' | 'plain'

interface DropdownVariantConfig {
    ariaHasPopup: 'menu' | 'dialog'
    buttonClassName: string
    chevronClassName?: string
    chevronSize?: number
    showLabel: boolean
    showEllipsisIcon: boolean
    showCustomIcon: boolean
    showChevron: boolean
}

function getDropdownVariantConfig(
    variant: DropdownButtonVariant
): DropdownVariantConfig {
    if (variant === 'icon') {
        return {
            ariaHasPopup: 'menu',
            buttonClassName: styles.buttonIcon,
            showLabel: false,
            showEllipsisIcon: false,
            showCustomIcon: true,
            showChevron: false,
        }
    }

    if (variant === 'plain') {
        return {
            ariaHasPopup: 'dialog',
            buttonClassName: '',
            showLabel: true,
            showEllipsisIcon: false,
            showCustomIcon: false,
            showChevron: false,
        }
    }

    if (variant === 'short') {
        return {
            ariaHasPopup: 'menu',
            buttonClassName: styles.buttonShort,
            showLabel: false,
            showEllipsisIcon: true,
            showCustomIcon: false,
            showChevron: false,
        }
    }

    if (variant === 'minimal') {
        return {
            ariaHasPopup: 'dialog',
            buttonClassName: styles.buttonMinimal,
            chevronClassName: styles.chevronMinimal,
            chevronSize: 12,
            showLabel: true,
            showEllipsisIcon: false,
            showCustomIcon: false,
            showChevron: true,
        }
    }

    return {
        ariaHasPopup: 'dialog',
        buttonClassName: styles.button,
        chevronClassName: styles.chevron,
        chevronSize: 14,
        showLabel: true,
        showEllipsisIcon: false,
        showCustomIcon: false,
        showChevron: true,
    }
}

export interface DropdownButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    label?: string
    icon?: React.ReactNode
    /** Shown before the label in variants that show one. */
    leadingIcon?: React.ReactNode
    menu?:
        | React.ReactNode
        | ((controls: { closeDropdown: () => void }) => React.ReactNode)
    buttonVariant?: DropdownButtonVariant
}

export const DropdownButton = forwardRef<
    HTMLButtonElement,
    DropdownButtonProps
>(function DropdownButton(
    {
        label,
        icon,
        leadingIcon,
        menu,
        buttonVariant = 'long',
        className,
        onClick,
        children,
        ...props
    },
    ref
) {
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useRef<HTMLDivElement | null>(null)

    const closeDropdown = () => {
        setIsOpen(false)
    }

    useEffect(() => {
        if (!isOpen) return

        const onDocumentMouseDown = (event: MouseEvent) => {
            const container = containerRef.current
            if (!container) return
            if (
                event.target instanceof Element &&
                event.target.closest('[data-dropdown-overlay-portal]')
            )
                return

            if (!container.contains(event.target as Node)) {
                closeDropdown()
            }
        }

        const onDocumentKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                closeDropdown()
            }
        }

        // Pointerdown in capture phase: canvases that cancel pointerdown never fire mousedown.
        document.addEventListener('pointerdown', onDocumentMouseDown, true)
        document.addEventListener('keydown', onDocumentKeyDown)

        return () => {
            document.removeEventListener(
                'pointerdown',
                onDocumentMouseDown,
                true
            )
            document.removeEventListener('keydown', onDocumentKeyDown)
        }
    }, [isOpen])

    const variant = getDropdownVariantConfig(buttonVariant)

    const handleButtonClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
        onClick?.(event)
        if (event.defaultPrevented) return

        setIsOpen((current) => !current)
    }

    return (
        <div
            ref={containerRef}
            style={{ position: 'relative', minWidth: 0, maxWidth: '100%' }}
        >
            <button
                type="button"
                ref={ref}
                className={[variant.buttonClassName, className]
                    .filter(Boolean)
                    .join(' ')}
                aria-haspopup={variant.ariaHasPopup}
                aria-expanded={isOpen}
                onClick={handleButtonClick}
                {...props}
            >
                {children ?? (
                    <>
                        {variant.showLabel && leadingIcon && (
                            <span
                                className={styles.leadingIcon}
                                aria-hidden="true"
                            >
                                {leadingIcon}
                            </span>
                        )}
                        {variant.showLabel && <span>{label}</span>}
                        {variant.showCustomIcon ? (
                            isOpen ? (
                                <IoClose size={20} aria-hidden="true" />
                            ) : (
                                icon
                            )
                        ) : variant.showEllipsisIcon ? (
                            <FaEllipsisVertical
                                className={styles.shortIcon}
                                aria-hidden="true"
                            />
                        ) : variant.showChevron ? (
                            <FiChevronDown
                                className={variant.chevronClassName}
                                aria-hidden="true"
                                size={variant.chevronSize}
                            />
                        ) : null}
                    </>
                )}
            </button>
            {isOpen &&
                (typeof menu === 'function' ? menu({ closeDropdown }) : menu)}
        </div>
    )
})
