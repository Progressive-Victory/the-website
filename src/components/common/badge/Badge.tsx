'use client'

import styles from './Badge.module.css'
import { BADGE_OUTLINE } from '@/components/common/icons/VerifiedBadgeIcon'
import { cn } from '@/util'
import { useId, useMemo, type HTMLAttributes, type ReactNode } from 'react'

/*
 * How To Use:
 *
 * Badge draws a filled shape behind an icon, logo or short text. The shape is
 * filled with `currentColor`, so set its color with the CSS `color` property
 * and its size with `className`. Shapes stay square; in a non-square box the
 * shape is centered. Pass icons through `icon` so every badge gives them the
 * same size and inset, whatever the badge size. For a border that follows the
 * shape, set `--badge-border-width` (a % of the badge size, so it scales with
 * the badge) and `--badge-border-color` in `className`.
 *
 *
 *
 * BadgeProps:
 * - shape: The outline to draw. Defaults to 'continuous'.
 * - roundness: 0 to 1, for the shapes that have corners. 0 is a square and 1
 *   is a circle. Each shape has its own default (see Shapes).
 * - icon: An icon or image, scaled to fill 75% of the badge and centered.
 * - cutout: `{ src, className? }`. An image whose shape is punched out of the
 *   badge (like the check in the verified badge), at the same size as `icon`.
 *   Only its alpha is used, so any color of image works. `className` styles
 *   the SVG `<image>` (transforms are relative to the image).
 * - className: Size and color.
 * - children: Other content (e.g. short text) centered on top of the shape.
 *   Ignored when `icon` is set.
 *
 *
 * Shapes:
 *     - 'circle': A circle.
 *     - 'square': A square with sharp corners.
 *     - 'rounded': A normal rounded rectangle (like CSS border-radius).
 *       roundness is the corner radius; default 0.45.
 *     - 'superellipse': A true squircle (|x|^n + |y|^n = 1). roundness is
 *       2/n; default 0.4, close to an iOS app icon.
 *     - 'continuous': Apple-style continuous corners (flat sides, corners that
 *       ease in, 60% smoothing like Figma's iOS preset). roundness is the
 *       corner radius; default 0.45, the iOS app icon proportion.
 *     - 'stamp': The eight-lobed verification badge shape.
 *
 *
 *
 * Example usage:
 *
 * <Badge
 *     shape="superellipse"
 *     className={styles.positionBadge}
 *     icon={<Image src="/images/Logo_White.svg" alt="" width={16} height={16} />}
 * />
 *
 */

export type BadgeShape =
    'circle' | 'square' | 'rounded' | 'superellipse' | 'continuous' | 'stamp'

const DEFAULT_ROUNDNESS: Partial<Record<BadgeShape, number>> = {
    rounded: 0.45,
    superellipse: 0.4,
    continuous: 0.45,
}

const SIZE = 100
const HALF = SIZE / 2
const SMOOTHING = 0.6
const ICON_SCALE = 0.75
const SUPERELLIPSE_POINTS = 96

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const num = (value: number) => Number(value.toFixed(3))
const radians = (degrees: number) => (degrees * Math.PI) / 180

const roundedPath = (radius: number) => {
    const r = num(radius)
    const far = num(SIZE - radius)
    return (
        `M${r} 0H${far}A${r} ${r} 0 0 1 ${SIZE} ${r}` +
        `V${far}A${r} ${r} 0 0 1 ${far} ${SIZE}` +
        `H${r}A${r} ${r} 0 0 1 0 ${far}` +
        `V${r}A${r} ${r} 0 0 1 ${r} 0Z`
    )
}

const superellipsePath = (roundness: number) => {
    const exponent = Math.max(0.01, roundness)
    const points = Array.from({ length: SUPERELLIPSE_POINTS }, (_, index) => {
        const angle = (index / SUPERELLIPSE_POINTS) * Math.PI * 2
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const x = HALF + HALF * Math.sign(cos) * Math.abs(cos) ** exponent
        const y = HALF + HALF * Math.sign(sin) * Math.abs(sin) ** exponent
        return `${num(x)} ${num(y)}`
    })
    return `M${points.join('L')}Z`
}

// Figma's corner smoothing construction (as in the figma-squircle library).
const continuousPath = (radius: number) => {
    if (radius === 0) return roundedPath(0)

    const smoothing = Math.min(SMOOTHING, HALF / radius - 1)
    const p = Math.min((1 + SMOOTHING) * radius, HALF)
    const arcMeasure = 90 * (1 - smoothing)
    const arc = Math.sin(radians(arcMeasure / 2)) * radius * Math.SQRT2
    const alpha = (90 - arcMeasure) / 2
    const p3ToP4 = radius * Math.tan(radians(alpha / 2))
    const beta = 45 * smoothing
    const c = p3ToP4 * Math.cos(radians(beta))
    const d = c * Math.tan(radians(beta))
    const b = (p - arc - c - d) / 3
    const a = 2 * b

    const [A, AB, ABC, C, D, BC, R, ARC, P] = [
        a,
        a + b,
        a + b + c,
        c,
        d,
        b + c,
        radius,
        arc,
        p,
    ].map(num)
    const far = num(SIZE - p)

    return (
        `M${far} 0` +
        `c${A} 0 ${AB} 0 ${ABC} ${D}` +
        `a${R} ${R} 0 0 1 ${ARC} ${ARC}` +
        `c${D} ${C} ${D} ${BC} ${D} ${ABC}` +
        `L${SIZE} ${far}` +
        `c0 ${A} 0 ${AB} ${-D} ${ABC}` +
        `a${R} ${R} 0 0 1 ${-ARC} ${ARC}` +
        `c${-C} ${D} ${-BC} ${D} ${-ABC} ${D}` +
        `L${P} ${SIZE}` +
        `c${-A} 0 ${-AB} 0 ${-ABC} ${-D}` +
        `a${R} ${R} 0 0 1 ${-ARC} ${-ARC}` +
        `c${-D} ${-C} ${-D} ${-BC} ${-D} ${-ABC}` +
        `L0 ${P}` +
        `c0 ${-A} 0 ${-AB} ${D} ${-ABC}` +
        `a${R} ${R} 0 0 1 ${ARC} ${-ARC}` +
        `c${C} ${-D} ${BC} ${-D} ${ABC} ${-D}Z`
    )
}

const shapeGeometry = (
    shape: BadgeShape,
    roundness: number
): { size: number; d: string } => {
    switch (shape) {
        case 'circle':
            return { size: SIZE, d: roundedPath(HALF) }
        case 'square':
            return { size: SIZE, d: roundedPath(0) }
        case 'rounded':
            return { size: SIZE, d: roundedPath(roundness * HALF) }
        case 'superellipse':
            return { size: SIZE, d: superellipsePath(roundness) }
        case 'continuous':
            return { size: SIZE, d: continuousPath(roundness * HALF) }
        case 'stamp':
            return { size: 24, d: BADGE_OUTLINE }
    }
}

export interface BadgeCutout {
    src: string
    className?: string
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
    shape?: BadgeShape
    roundness?: number
    icon?: ReactNode
    cutout?: BadgeCutout
}

export function Badge({
    shape = 'continuous',
    roundness,
    icon,
    cutout,
    className,
    children,
    ...props
}: BadgeProps) {
    const amount = clamp(roundness ?? DEFAULT_ROUNDNESS[shape] ?? 0)
    const id = useId()
    const clipId = `${id}clip`
    const maskId = `${id}mask`
    const filterId = `${id}filter`
    const { size, d } = useMemo(
        () => shapeGeometry(shape, amount),
        [shape, amount]
    )
    const iconSize = size * ICON_SCALE
    const iconInset = (size - iconSize) / 2

    return (
        <span className={cn(styles.badge, className)} {...props}>
            <svg
                viewBox={`0 0 ${size} ${size}`}
                aria-hidden="true"
                className={styles.shape}
            >
                <clipPath id={clipId}>
                    <path d={d} />
                </clipPath>
                {cutout && (
                    <>
                        <filter id={filterId}>
                            <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" />
                        </filter>
                        <mask id={maskId}>
                            <path d={d} fill="white" />
                            <image
                                href={cutout.src}
                                x={iconInset}
                                y={iconInset}
                                width={iconSize}
                                height={iconSize}
                                filter={`url(#${filterId})`}
                                className={cn(styles.cutout, cutout.className)}
                            />
                        </mask>
                    </>
                )}
                <path
                    d={d}
                    clipPath={`url(#${clipId})`}
                    mask={cutout && `url(#${maskId})`}
                />
            </svg>
            {icon ? (
                <span className={styles.icon}>{icon}</span>
            ) : (
                children && <span className={styles.content}>{children}</span>
            )}
        </span>
    )
}
