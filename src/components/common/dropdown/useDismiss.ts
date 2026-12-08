'use client'

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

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
