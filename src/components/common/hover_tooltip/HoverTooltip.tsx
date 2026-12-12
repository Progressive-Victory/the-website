'use client'

import styles from './HoverTooltip.module.css'
import { cn } from '@/util'
import {
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

// Long enough that a cursor passing over while scrolling doesn't open it,
// short enough that a deliberate hover feels immediate.
const SHOW_DELAY_MS = 200
const GAP_PX = 6

type Placement = 'right' | 'left'

interface HoverTooltipProps {
    content: ReactNode
    children: ReactNode
    className?: string
    /** Which side the tooltip opens on. Use `left` near a right edge. */
    placement?: Placement
    /** `card` matches the list row indicator legend (white card). */
    variant?: 'dark' | 'card'
}

function positionFor(anchor: DOMRect, placement: Placement): CSSProperties {
    const middleY = anchor.top + anchor.height / 2
    if (placement === 'left')
        return {
            top: middleY,
            left: anchor.left - GAP_PX,
            transform: 'translate(-100%, -50%)',
        }
    return {
        top: middleY,
        left: anchor.right + GAP_PX,
        transform: 'translateY(-50%)',
    }
}

export function HoverTooltip({
    content,
    children,
    className,
    placement = 'right',
    variant = 'dark',
}: HoverTooltipProps) {
    const [visible, setVisible] = useState(false)
    const [mounted, setMounted] = useState(false)
    const [position, setPosition] = useState<CSSProperties>()
    const anchorRef = useRef<HTMLSpanElement>(null)
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

    const hide = () => {
        clearTimeout(timer.current)
        setVisible(false)
    }

    useEffect(() => {
        setMounted(true)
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
            ref={anchorRef}
            className={cn(styles.anchor, className)}
            title=""
            onPointerEnter={(event) => {
                if (event.pointerType === 'touch') return
                clearTimeout(timer.current)
                timer.current = setTimeout(() => {
                    const rect = anchorRef.current?.getBoundingClientRect()
                    if (rect) setPosition(positionFor(rect, placement))
                    setVisible(true)
                }, SHOW_DELAY_MS)
            }}
            onPointerLeave={hide}
        >
            {children}
            {mounted &&
                createPortal(
                    <span
                        className={cn(
                            styles.tooltip,
                            variant === 'card' && styles.card,
                            visible && styles.visible
                        )}
                        style={position}
                        data-visible={visible}
                        aria-hidden="true"
                    >
                        {content}
                    </span>,
                    document.body
                )}
        </span>
    )
}
