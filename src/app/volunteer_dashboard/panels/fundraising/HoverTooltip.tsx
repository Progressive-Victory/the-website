'use client'

import styles from './HoverTooltip.module.css'
import { cn } from '@/util'
import { useEffect, useRef, useState, type ReactNode } from 'react'

// Long enough that a cursor passing over while scrolling doesn't open it,
// short enough that a deliberate hover feels immediate.
const SHOW_DELAY_MS = 200

interface HoverTooltipProps {
    content: ReactNode
    children: ReactNode
    className?: string
    /** Which side the tooltip opens on. Use `left` near a right edge. */
    placement?: 'right' | 'left'
}

export function HoverTooltip({
    content,
    children,
    className,
    placement = 'right',
}: HoverTooltipProps) {
    const [visible, setVisible] = useState(false)
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

    const hide = () => {
        clearTimeout(timer.current)
        setVisible(false)
    }

    useEffect(() => {
        const cancel = () => {
            clearTimeout(timer.current)
            setVisible(false)
        }
        window.addEventListener('scroll', cancel, true)
        return () => {
            window.removeEventListener('scroll', cancel, true)
            clearTimeout(timer.current)
        }
    }, [])

    return (
        <span
            className={cn(styles.anchor, className)}
            onPointerEnter={(event) => {
                if (event.pointerType === 'touch') return
                clearTimeout(timer.current)
                timer.current = setTimeout(
                    () => setVisible(true),
                    SHOW_DELAY_MS
                )
            }}
            onPointerLeave={hide}
        >
            {children}
            <span
                className={cn(
                    styles.tooltip,
                    placement === 'left' && styles.left,
                    visible && styles.visible
                )}
                data-visible={visible}
                aria-hidden="true"
            >
                {content}
            </span>
        </span>
    )
}
