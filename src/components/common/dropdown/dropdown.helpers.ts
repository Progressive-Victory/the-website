'use client'

import type {
    DateRangePreset,
    DateRangeValue,
} from './menu_types/DateRangeMenu'
import { areOverlayStylesEqual, isSameDate } from '@/util'
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type RefObject,
} from 'react'

export type DropdownMenuNarrowLayoutMode = 'container' | 'trigger' | 'flow'

export type DropdownMenuAlign = 'auto' | 'start' | 'end'

export const DROPDOWN_MENU_LAYOUT_CONFIG = {
    viewportPadding: 12,
    narrowBreakpointQuery: '(max-width: 53rem)',
    parentGrowthThreshold: 24,
    triggerBoundaryInset: 8,
    overlayOffset: 6,
} as const

const INITIAL_OVERLAY_RESPONSIVE_STYLE: CSSProperties = {
    maxWidth: `calc(100dvw - ${DROPDOWN_MENU_LAYOUT_CONFIG.viewportPadding * 2}px)`,
}

interface RectLike {
    left: number
    right: number
}

interface VerticalRectLike {
    top: number
    bottom: number
}

export function getFlipBoundary(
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

export function computeVerticalOverlayStyle(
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

export function shouldAlignLeftWithinBoundary(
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

export function computeResponsiveOverlayStyle({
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

interface ViewportFit {
    maxHeight?: number
    offset: number
    narrow: boolean
}

const NO_VIEWPORT_FIT: ViewportFit = { offset: 0, narrow: false }

export function measureViewportFit(
    overlay: HTMLElement
): ViewportFit | undefined {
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

export function getSubmenuPosition(
    buttonRect: DOMRect,
    menuWidth: number,
    menuHeight: number
): CSSProperties {
    const viewportPadding = 12
    const gap = 6
    const opensLeft =
        buttonRect.right + gap + menuWidth > window.innerWidth - viewportPadding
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

    return {
        position: 'fixed',
        top: `${Math.round(top)}px`,
        left: `${Math.round(Math.max(viewportPadding, left))}px`,
        right: 'auto',
    }
}

export const sameRange = <P extends string>(
    a: DateRangeValue<P>,
    b: DateRangeValue<P>
) =>
    a.preset === b.preset &&
    isSameDate(a.start, b.start) &&
    isSameDate(a.end, b.end)

export function matchPreset<P extends string>(
    presets: readonly DateRangePreset<P>[],
    start: Date | null,
    end: Date | null
): P | null {
    if (!start || !end) return null

    const match = presets.find((preset) => {
        const [presetStart, presetEnd] = preset.getRange()
        return isSameDate(start, presetStart) && isSameDate(end, presetEnd)
    })
    return match?.key ?? null
}

export function useDismiss(
    ref: RefObject<HTMLElement | null>,
    open: boolean,
    onDismiss: () => void
) {
    const onDismissRef = useRef(onDismiss)

    useLayoutEffect(() => {
        onDismissRef.current = onDismiss
    })

    useEffect(() => {
        if (!open) return

        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target
            if (
                target instanceof Element &&
                target.closest('[data-dropdown-overlay-portal]')
            )
                return

            if (!ref.current?.contains(target as Node)) onDismissRef.current()
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onDismissRef.current()
        }

        // Capture phase: canvases that cancel pointerdown never fire mousedown.
        document.addEventListener('pointerdown', handlePointerDown, true)
        document.addEventListener('keydown', handleKeyDown)

        return () => {
            document.removeEventListener('pointerdown', handlePointerDown, true)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [open, ref])
}

interface UseDropdownPositionInput {
    overlayRef: RefObject<HTMLDivElement | null>
    narrowLayoutMode: DropdownMenuNarrowLayoutMode
    align: DropdownMenuAlign
}

export function useDropdownPosition({
    overlayRef,
    narrowLayoutMode,
    align,
}: UseDropdownPositionInput): CSSProperties {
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

export function useFitToViewport(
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

export function useSubmenuPosition(
    isOpen: boolean,
    buttonRef: RefObject<HTMLButtonElement | null>,
    menuRef: RefObject<HTMLDivElement | null>
): CSSProperties | null {
    const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null)

    useLayoutEffect(() => {
        const button = buttonRef.current
        const submenu = menuRef.current
        if (!isOpen || !button || !submenu) return

        const updatePosition = () =>
            setMenuStyle(
                getSubmenuPosition(
                    button.getBoundingClientRect(),
                    submenu.offsetWidth,
                    submenu.offsetHeight
                )
            )

        updatePosition()
        window.addEventListener('resize', updatePosition)
        window.addEventListener('scroll', updatePosition, true)

        return () => {
            window.removeEventListener('resize', updatePosition)
            window.removeEventListener('scroll', updatePosition, true)
        }
    }, [isOpen, buttonRef, menuRef])

    return menuStyle
}
