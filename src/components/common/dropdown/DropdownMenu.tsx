'use client'

import { DropdownContext } from './DropdownButton'
import styles from './DropdownMenu.module.css'
import { areOverlayStylesEqual, cn } from '@/util'
import {
    createContext,
    forwardRef,
    useContext,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ButtonHTMLAttributes,
    type CSSProperties,
    type Dispatch,
    type HTMLAttributes,
    type Key,
    type KeyboardEvent,
    type MouseEvent,
    type ReactNode,
    type RefObject,
    type SetStateAction,
} from 'react'
import { createPortal } from 'react-dom'
import { FiCheck, FiChevronRight, FiX } from 'react-icons/fi'

/*
 * How To Use:
 *
 * DropdownMenu is the floating panel that opens from a DropdownButton. It
 * handles positioning, the optional header (title + close button) and the
 * optional footer. Its children are the menu content.
 *
 * For the standard menu (rows, sub-menus, checkmarks) put a DropdownMenuList
 * inside it. For anything else, pass your own content as children.
 *
 *
 *
 * DropdownMenuProps:
 * - label: Title shown in the header with a close button.
 * - onClose: Called by the close button, and by DropdownMenuItem /
 *   DropdownMenuOptions after a choice. Defaults to closing the surrounding
 *   DropdownButton, so it is rarely needed.
 * - header: Replaces the default header entirely.
 * - footer / footerButtonLabel / footerButtonOnClick: Optional footer.
 * - align: 'auto' | 'start' | 'end' horizontal alignment to the trigger.
 * - narrowLayoutMode: 'container' | 'trigger' | 'flow' sizing on narrow screens.
 * - fitToViewport: Shift the menu up and cap its height to stay on screen.
 *
 *
 * Default menu subcomponents:
 *     - DropdownMenuList: Column wrapper for menu rows.
 *     - DropdownMenuItem: A row. `onSelect` runs on click and closes the whole
 *       menu unless `keepOpen` is set. Supports `icon`, `checked`, `selected`
 *       and a nested `menu`.
 *     - DropdownMenuOptions: A row that opens a single-choice sub-menu built
 *       from `options`. Picking the checked option clears it.
 *     - DropdownMenuEmpty: Muted message for empty menus.
 *
 *
 *
 * Example usage:
 *
 * import { DropdownButton, DropdownMenu, DropdownMenuItem, DropdownMenuList,
 *     DropdownMenuOptions } from '@/components/common'
 *
 *
 * <DropdownButton
 *     label="Filter"
 *     menu={
 *         <DropdownMenu label="Filter by">
 *             <DropdownMenuList>
 *                 <DropdownMenuItem checked={!tier} onSelect={() => setTier(undefined)}>
 *                     All
 *                 </DropdownMenuItem>
 *                 <DropdownMenuOptions
 *                     label="Tier"
 *                     icon={<FaLayerGroup />}
 *                     options={TIER_OPTIONS}
 *                     getKey={(option) => option.value}
 *                     getLabel={(option) => option.label}
 *                     value={tier}
 *                     onChange={(option) => setTier(option?.value)}
 *                 />
 *             </DropdownMenuList>
 *         </DropdownMenu>
 *     }
 * />
 *
 */

type DropdownMenuNarrowLayoutMode = 'container' | 'trigger' | 'flow'

type DropdownMenuAlign = 'auto' | 'start' | 'end'

const DROPDOWN_MENU_LAYOUT_CONFIG = {
    viewportPadding: 12,
    narrowBreakpointQuery: '(max-width: 53rem)',
    parentGrowthThreshold: 24,
    triggerBoundaryInset: 8,
    overlayOffset: 6,
} as const

const INITIAL_OVERLAY_RESPONSIVE_STYLE: CSSProperties = {
    maxWidth: `calc(100dvw - ${DROPDOWN_MENU_LAYOUT_CONFIG.viewportPadding * 2}px)`,
}

interface DropdownMenuContextValue {
    openMenuId: string | null
    setOpenMenuId: Dispatch<SetStateAction<string | null>>
}

export const DropdownMenuContext =
    createContext<DropdownMenuContextValue | null>(null)

interface RectLike {
    left: number
    right: number
}

interface VerticalRectLike {
    top: number
    bottom: number
}

function getFlipBoundary(
    anchor: HTMLElement
): (RectLike & VerticalRectLike) | undefined {
    const boundary = anchor.closest('[data-dropdown-boundary]')
    if (!boundary) return undefined

    const rect = boundary.getBoundingClientRect()
    const header = boundary.querySelector('[data-dropdown-boundary-top]')
    const firstContent =
        header?.nextElementSibling ?? boundary.firstElementChild
    const lastContent = boundary.lastElementChild

    return {
        left: rect.left,
        right: rect.right,
        top: firstContent?.getBoundingClientRect().top ?? rect.top,
        bottom: lastContent?.getBoundingClientRect().bottom ?? rect.bottom,
    }
}

function computeVerticalOverlayStyle(
    anchorRect: VerticalRectLike,
    boundary: VerticalRectLike,
    overlayHeight: number
): CSSProperties {
    const { overlayOffset } = DROPDOWN_MENU_LAYOUT_CONFIG
    const spaceBelow = boundary.bottom - anchorRect.bottom
    const spaceAbove = anchorRect.top - boundary.top
    const openAbove =
        overlayHeight + overlayOffset > spaceBelow && spaceAbove > spaceBelow

    return openAbove
        ? { top: 'auto', bottom: `calc(100% + ${overlayOffset}px)` }
        : { bottom: undefined }
}

interface ComputeResponsiveOverlayStyleInput {
    narrowLayoutMode: DropdownMenuNarrowLayoutMode
    align: DropdownMenuAlign
    isNarrowLayout: boolean
    viewportWidth: number
    viewportMaxWidth: number
    anchorRect: RectLike
    anchorWidth: number
    boundaryRect: RectLike
    flipBoundaryRect?: RectLike
    overlayScrollWidth: number
}

function shouldAlignLeftWithinBoundary(
    align: DropdownMenuAlign,
    anchorRect: RectLike,
    boundaryRect: RectLike,
    fitWidth: number,
    viewportWidth: number
) {
    const { viewportPadding, triggerBoundaryInset } =
        DROPDOWN_MENU_LAYOUT_CONFIG
    const minLeft = Math.max(
        boundaryRect.left + triggerBoundaryInset,
        viewportPadding
    )
    const maxRight = Math.min(
        boundaryRect.right - triggerBoundaryInset,
        viewportWidth - viewportPadding
    )
    const roomAlignedLeft = maxRight - anchorRect.left
    const roomAlignedRight = anchorRect.right - minLeft
    const preferLeft = align === 'start'

    if (fitWidth <= (preferLeft ? roomAlignedLeft : roomAlignedRight))
        return preferLeft
    if (fitWidth <= (preferLeft ? roomAlignedRight : roomAlignedLeft))
        return !preferLeft
    return roomAlignedLeft >= roomAlignedRight
}

function computeResponsiveOverlayStyle({
    narrowLayoutMode,
    align,
    isNarrowLayout,
    viewportWidth,
    viewportMaxWidth,
    anchorRect,
    anchorWidth,
    boundaryRect,
    flipBoundaryRect,
    overlayScrollWidth,
}: ComputeResponsiveOverlayStyleInput): CSSProperties {
    if (isNarrowLayout) {
        if (narrowLayoutMode === 'flow') {
            return {
                position: 'static',
                top: 'auto',
                left: 'auto',
                right: 'auto',
                width: '100%',
                minWidth: '100%',
                maxWidth: '100%',
                marginTop: '0',
            }
        }

        const boundaryInset =
            narrowLayoutMode === 'container'
                ? 0
                : DROPDOWN_MENU_LAYOUT_CONFIG.triggerBoundaryInset
        const boundaryStart = Math.max(
            boundaryRect.left + boundaryInset,
            DROPDOWN_MENU_LAYOUT_CONFIG.viewportPadding
        )
        const usableEnd = Math.min(
            boundaryRect.right - boundaryInset,
            viewportWidth - DROPDOWN_MENU_LAYOUT_CONFIG.viewportPadding
        )
        const usableStart =
            narrowLayoutMode === 'trigger'
                ? Math.max(anchorRect.left, boundaryStart)
                : boundaryStart
        const availableWidth = Math.max(0, usableEnd - usableStart)
        const width = Math.min(
            Math.max(anchorWidth, availableWidth),
            viewportMaxWidth
        )
        const leftOffset = usableStart - anchorRect.left

        return {
            left: `${Math.round(leftOffset)}px`,
            right: 'auto',
            width: `${Math.floor(width)}px`,
            minWidth: `${Math.floor(width)}px`,
            maxWidth: `${Math.floor(width)}px`,
        }
    }

    const fitWidth = Math.min(overlayScrollWidth, viewportMaxWidth)
    const rightAlignedStart = anchorRect.right - fitWidth
    const leftAlignedEnd = anchorRect.left + fitWidth
    const fitsWhenAlignedLeft =
        rightAlignedStart < DROPDOWN_MENU_LAYOUT_CONFIG.viewportPadding &&
        leftAlignedEnd <=
            viewportWidth - DROPDOWN_MENU_LAYOUT_CONFIG.viewportPadding
    const shouldAlignLeft = flipBoundaryRect
        ? shouldAlignLeftWithinBoundary(
              align,
              anchorRect,
              flipBoundaryRect,
              fitWidth,
              viewportWidth
          )
        : align === 'start' || (align === 'auto' && fitsWhenAlignedLeft)

    return {
        position: undefined,
        top: undefined,
        marginTop: undefined,
        left: shouldAlignLeft ? '0px' : 'auto',
        right: shouldAlignLeft ? 'auto' : '0px',
        width: undefined,
        minWidth: undefined,
        maxWidth: `${Math.floor(viewportMaxWidth)}px`,
    }
}

interface UseDropdownMenuResponsiveStyleInput {
    overlayRef: RefObject<HTMLDivElement | null>
    narrowLayoutMode: DropdownMenuNarrowLayoutMode
    align: DropdownMenuAlign
}

function useDropdownMenuResponsiveStyle({
    overlayRef,
    narrowLayoutMode,
    align,
}: UseDropdownMenuResponsiveStyleInput): CSSProperties {
    const [responsiveStyle, setResponsiveStyle] = useState<CSSProperties>(
        INITIAL_OVERLAY_RESPONSIVE_STYLE
    )

    useLayoutEffect(() => {
        const overlay = overlayRef.current
        if (!overlay) return

        const {
            viewportPadding,
            narrowBreakpointQuery,
            parentGrowthThreshold,
        } = DROPDOWN_MENU_LAYOUT_CONFIG

        const narrowLayoutMedia = window.matchMedia(narrowBreakpointQuery)
        let frame = 0

        const findResponsiveBoundary = (anchor: HTMLElement): HTMLElement => {
            const anchorWidth = anchor.clientWidth
            let node: HTMLElement | null = anchor

            while (node) {
                const parentElement = node.parentElement
                if (!(parentElement instanceof HTMLElement)) {
                    break
                }

                const parent: HTMLElement = parentElement
                if (parent.clientWidth >= anchorWidth + parentGrowthThreshold) {
                    return parent
                }
                node = parent
            }

            return anchor
        }

        const computeAnchoredStyle = (
            overlay: HTMLElement,
            anchor: HTMLElement,
            viewportWidth: number,
            viewportMaxWidth: number
        ): CSSProperties => {
            const isNarrowLayout = narrowLayoutMedia.matches
            const anchorRect = anchor.getBoundingClientRect()
            const flipBoundary = getFlipBoundary(anchor)
            const style = computeResponsiveOverlayStyle({
                narrowLayoutMode,
                align,
                isNarrowLayout,
                viewportWidth,
                viewportMaxWidth,
                anchorRect,
                anchorWidth: anchor.clientWidth,
                boundaryRect:
                    findResponsiveBoundary(anchor).getBoundingClientRect(),
                flipBoundaryRect: flipBoundary,
                overlayScrollWidth: overlay.scrollWidth,
            })

            if (
                !flipBoundary ||
                (isNarrowLayout && narrowLayoutMode === 'flow')
            )
                return style

            return {
                ...style,
                ...computeVerticalOverlayStyle(
                    anchorRect,
                    flipBoundary,
                    overlay.offsetHeight
                ),
            }
        }

        const applyLayout = () => {
            const currentOverlay = overlayRef.current
            if (!currentOverlay) return

            const anchor =
                currentOverlay.offsetParent instanceof HTMLElement
                    ? currentOverlay.offsetParent
                    : null

            const viewportWidth = window.innerWidth
            const viewportMaxWidth = Math.max(
                0,
                viewportWidth - viewportPadding * 2
            )

            const nextStyle: CSSProperties = !anchor
                ? { maxWidth: `${Math.floor(viewportMaxWidth)}px` }
                : computeAnchoredStyle(
                      currentOverlay,
                      anchor,
                      viewportWidth,
                      viewportMaxWidth
                  )

            setResponsiveStyle((currentStyle) =>
                areOverlayStylesEqual(currentStyle, nextStyle)
                    ? currentStyle
                    : nextStyle
            )
        }

        const scheduleLayout = () => {
            cancelAnimationFrame(frame)
            frame = window.requestAnimationFrame(applyLayout)
        }

        applyLayout()

        const anchor =
            overlay.offsetParent instanceof HTMLElement
                ? overlay.offsetParent
                : null
        const boundary = anchor ? findResponsiveBoundary(anchor) : null
        const repositionOnScroll =
            anchor?.closest('[data-dropdown-boundary]') == null

        const resizeObserver = new ResizeObserver(scheduleLayout)
        resizeObserver.observe(overlay)
        if (anchor) resizeObserver.observe(anchor)
        if (boundary && boundary !== anchor) resizeObserver.observe(boundary)

        window.addEventListener('resize', scheduleLayout)
        if (repositionOnScroll)
            window.addEventListener('scroll', scheduleLayout, true)
        narrowLayoutMedia.addEventListener('change', scheduleLayout)

        return () => {
            cancelAnimationFrame(frame)
            resizeObserver.disconnect()
            window.removeEventListener('resize', scheduleLayout)
            window.removeEventListener('scroll', scheduleLayout, true)
            narrowLayoutMedia.removeEventListener('change', scheduleLayout)
        }
    }, [overlayRef, narrowLayoutMode, align])

    return responsiveStyle
}

interface ViewportFit {
    maxHeight?: number
    offset: number
    narrow: boolean
}

const NO_VIEWPORT_FIT: ViewportFit = { offset: 0, narrow: false }

function measureViewportFit(overlay: HTMLElement): ViewportFit | undefined {
    const anchor = overlay.offsetParent
    if (!(anchor instanceof HTMLElement)) return undefined

    const { viewportPadding, narrowBreakpointQuery, overlayOffset } =
        DROPDOWN_MENU_LAYOUT_CONFIG
    if (window.matchMedia(narrowBreakpointQuery).matches)
        return { offset: 0, narrow: true }

    const constrainedBottomMargin = 16
    const naturalHeight = overlay.scrollHeight
    const naturalTop = anchor.getBoundingClientRect().bottom + overlayOffset
    const naturalBottom = naturalTop + naturalHeight
    const viewportBottom =
        window.innerHeight -
        viewportPadding -
        (naturalBottom > window.innerHeight - viewportPadding
            ? constrainedBottomMargin
            : 0)

    const overflowBelow = Math.max(0, naturalBottom - viewportBottom)
    const offset = Math.min(
        overflowBelow,
        Math.max(0, naturalTop - viewportPadding)
    )
    const availableHeight = viewportBottom - (naturalTop - offset)

    return {
        offset: Math.floor(offset),
        maxHeight:
            availableHeight >= naturalHeight
                ? undefined
                : Math.max(0, Math.floor(availableHeight)),
        narrow: false,
    }
}

function useFitToViewport(
    overlayRef: RefObject<HTMLDivElement | null>,
    enabled: boolean,
    narrowLayoutMode: DropdownMenuNarrowLayoutMode
): CSSProperties {
    const [fit, setFit] = useState<ViewportFit>(NO_VIEWPORT_FIT)

    useLayoutEffect(() => {
        const overlay = overlayRef.current
        if (!enabled || !overlay) return

        const update = () => {
            const next = measureViewportFit(overlay)
            if (!next) return
            setFit((current) =>
                current.offset === next.offset &&
                current.maxHeight === next.maxHeight &&
                current.narrow === next.narrow
                    ? current
                    : next
            )
        }

        update()
        const resizeObserver = new ResizeObserver(update)
        resizeObserver.observe(overlay)
        window.addEventListener('resize', update)
        window.addEventListener('scroll', update, true)

        return () => {
            resizeObserver.disconnect()
            window.removeEventListener('resize', update)
            window.removeEventListener('scroll', update, true)
        }
    }, [overlayRef, enabled])

    if (!enabled) return {}

    return {
        maxHeight: fit.maxHeight != null ? `${fit.maxHeight}px` : undefined,
        transform: fit.offset ? `translateY(-${fit.offset}px)` : undefined,
        marginTop:
            fit.narrow && narrowLayoutMode === 'flow' ? '0.35rem' : undefined,
    }
}

export interface DropdownMenuProps extends React.HTMLAttributes<HTMLDivElement> {
    header?: React.ReactNode
    label?: React.ReactNode
    onClose?: () => void
    footer?: React.ReactNode
    footerButtonLabel?: React.ReactNode
    footerButtonOnClick?: () => void
    footerButtonDisabled?: boolean
    headerClassName?: string
    closeButtonClassName?: string
    bodyClassName?: string
    footerClassName?: string
    footerButtonClassName?: string
    narrowLayoutMode?: DropdownMenuNarrowLayoutMode
    align?: DropdownMenuAlign
    fitToViewport?: boolean
}

export const DropdownMenu = forwardRef<HTMLDivElement, DropdownMenuProps>(
    function DropdownMenu(
        {
            header,
            label,
            onClose,
            footer,
            footerButtonLabel,
            footerButtonOnClick,
            footerButtonDisabled,
            headerClassName,
            closeButtonClassName,
            bodyClassName,
            footerClassName,
            footerButtonClassName,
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
        const [openMenuId, setOpenMenuId] = useState<string | null>(null)
        const dropdown = useContext(DropdownContext)
        const close = onClose ?? dropdown?.close
        const responsiveStyle = useDropdownMenuResponsiveStyle({
            overlayRef: localRef,
            narrowLayoutMode,
            align,
        })
        const viewportFitStyle = useFitToViewport(
            localRef,
            fitToViewport,
            narrowLayoutMode
        )

        const shellClassName = [
            styles.shell,
            align === 'start' && styles.alignStart,
            className,
        ]
            .filter(Boolean)
            .join(' ')
        const headerClasses = [styles.header, headerClassName]
            .filter(Boolean)
            .join(' ')
        const bodyClasses = [styles.body, bodyClassName]
            .filter(Boolean)
            .join(' ')
        const footerClasses = [styles.footer, footerClassName]
            .filter(Boolean)
            .join(' ')
        const footerButtonClasses = [styles.footerButton, footerButtonClassName]
            .filter(Boolean)
            .join(' ')
        const closeClasses = [styles.closeButton, closeButtonClassName]
            .filter(Boolean)
            .join(' ')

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
                className={shellClassName}
                style={{ ...responsiveStyle, ...viewportFitStyle, ...style }}
                {...props}
            >
                <DropdownContext.Provider value={close ? { close } : null}>
                    <DropdownMenuContext.Provider
                        value={{ openMenuId, setOpenMenuId }}
                    >
                        {header ? (
                            <div className={headerClasses}>{header}</div>
                        ) : label ? (
                            <div className={headerClasses}>
                                <span className={styles.title}>{label}</span>
                                <button
                                    type="button"
                                    className={closeClasses}
                                    onClick={close}
                                    aria-label="Close overlay"
                                >
                                    <FiX size={16} aria-hidden="true" />
                                </button>
                            </div>
                        ) : null}
                        {children && (
                            <div className={bodyClasses}>{children}</div>
                        )}
                        {footer || footerButtonLabel ? (
                            <div className={footerClasses}>
                                {footer}
                                {footerButtonLabel ? (
                                    <button
                                        type="button"
                                        className={footerButtonClasses}
                                        onClick={footerButtonOnClick}
                                        disabled={footerButtonDisabled}
                                    >
                                        {footerButtonLabel}
                                    </button>
                                ) : null}
                            </div>
                        ) : null}
                    </DropdownMenuContext.Provider>
                </DropdownContext.Provider>
            </div>
        )
    }
)

export function DropdownMenuList({
    className,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    return <div className={cn(styles.list, className)} {...props} />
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
    'onSelect'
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
                <FiX size={14} className={styles.clearIcon} />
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

export function DropdownMenuItem({
    icon,
    selected,
    checked,
    menu,
    clearable = false,
    keepOpen = false,
    className,
    children,
    onClick,
    onCheckedChange,
    onSelect,
    onKeyDown,
    ...props
}: DropdownMenuItemProps) {
    const hasCheckmark = checked !== undefined
    const hasMenu = menu !== undefined
    const menuGroup = useContext(DropdownMenuContext)
    const dropdown = useContext(DropdownContext)
    const menuId = useId()
    const containerRef = useRef<HTMLDivElement>(null)
    const buttonRef = useRef<HTMLButtonElement>(null)
    const menuRef = useRef<HTMLDivElement>(null)
    const [closeTimer, setCloseTimer] =
        useState<ReturnType<typeof setTimeout>>()
    const [isLocallyOpen, setIsLocallyOpen] = useState(false)
    const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null)
    const isOpen = menuGroup ? menuGroup.openMenuId === menuId : isLocallyOpen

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

    useLayoutEffect(() => {
        const button = buttonRef.current
        const submenu = menuRef.current
        if (!isOpen || !button || !submenu) return

        const updatePosition = () => {
            const buttonRect = button.getBoundingClientRect()
            const menuWidth = submenu.offsetWidth
            const menuHeight = submenu.offsetHeight
            const viewportPadding = 12
            const gap = 6
            const opensLeft =
                buttonRect.right + gap + menuWidth >
                window.innerWidth - viewportPadding
            const left = opensLeft
                ? buttonRect.left - gap - menuWidth
                : buttonRect.right + gap
            const top = Math.min(
                Math.max(viewportPadding, buttonRect.top - 10),
                Math.max(
                    viewportPadding,
                    window.innerHeight - menuHeight - viewportPadding
                )
            )

            setMenuStyle({
                position: 'fixed',
                top: `${Math.round(top)}px`,
                left: `${Math.round(Math.max(viewportPadding, left))}px`,
                right: 'auto',
            })
        }

        updatePosition()
        window.addEventListener('resize', updatePosition)
        window.addEventListener('scroll', updatePosition, true)

        return () => {
            window.removeEventListener('resize', updatePosition)
            window.removeEventListener('scroll', updatePosition, true)
        }
    }, [isOpen])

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

        onSelect?.()
        if (onSelect && !keepOpen) dropdown?.close()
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
                aria-current={checked ? 'true' : undefined}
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
                        className={styles.menu}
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

export interface DropdownMenuOptionsProps<T> {
    label: ReactNode
    icon?: ReactNode
    options: readonly T[]
    value: Key | null | undefined
    onChange: (option: T | undefined) => void
    getKey: (option: T) => Key
    getLabel: (option: T) => ReactNode
    emptyMessage?: ReactNode
}

export function DropdownMenuOptions<T>({
    label,
    icon,
    options,
    value,
    onChange,
    getKey,
    getLabel,
    emptyMessage,
}: DropdownMenuOptionsProps<T>) {
    return (
        <DropdownMenuItem
            icon={icon}
            selected={value != null}
            menu={
                <DropdownMenuList>
                    {emptyMessage && !options.length && (
                        <DropdownMenuEmpty>{emptyMessage}</DropdownMenuEmpty>
                    )}
                    {options.map((option) => {
                        const key = getKey(option)
                        const checked = key === value
                        return (
                            <DropdownMenuItem
                                key={key}
                                checked={checked}
                                onSelect={() =>
                                    onChange(checked ? undefined : option)
                                }
                            >
                                {getLabel(option)}
                            </DropdownMenuItem>
                        )
                    })}
                </DropdownMenuList>
            }
        >
            {label}
        </DropdownMenuItem>
    )
}
