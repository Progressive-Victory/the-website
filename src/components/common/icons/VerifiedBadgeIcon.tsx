import { useId, type ReactElement, type SVGProps } from 'react'
import { FaCheck, FaTimes } from 'react-icons/fa'

interface VerifiedBadgeIconProps extends SVGProps<SVGSVGElement> {
    size?: number | string
    variant?: 'solid' | 'outline'
    mark?: 'check' | 'x' | 'none'
    /** Fills the mark with this color; without it the mark is cut out of the badge. */
    checkColor?: string
}

// Outer edge of the eight lobes, for the outline variant.
export const BADGE_OUTLINE =
    'M8.142 2.685A4.4 4.4 0 0 1 15.858 2.685A4.4 4.4 0 0 1 21.315 8.142' +
    'A4.4 4.4 0 0 1 21.315 15.858A4.4 4.4 0 0 1 15.858 21.315' +
    'A4.4 4.4 0 0 1 8.142 21.315A4.4 4.4 0 0 1 2.685 15.858' +
    'A4.4 4.4 0 0 1 2.685 8.142A4.4 4.4 0 0 1 8.142 2.685Z'

const LOBE_CENTERS = [
    [12, 4.8],
    [17.091, 6.909],
    [19.2, 12],
    [17.091, 17.091],
    [12, 19.2],
    [6.909, 17.091],
    [4.8, 12],
    [6.909, 6.909],
]

export function VerifiedBadgeIcon({
    size = '1em',
    variant = 'solid',
    mark = 'check',
    checkColor,
    ...props
}: VerifiedBadgeIconProps): ReactElement {
    const maskId = useId()
    const Mark = mark === 'x' ? FaTimes : FaCheck
    const check = (color: string) => (
        <Mark x="6.5" y="6.5" size="11" color={color} />
    )

    if (variant === 'outline')
        return (
            <svg
                viewBox="0 0 24 24"
                width={size}
                height={size}
                fill="none"
                aria-hidden="true"
                {...props}
            >
                <clipPath id={maskId}>
                    <path d={BADGE_OUTLINE} />
                </clipPath>
                <path
                    d={BADGE_OUTLINE}
                    stroke="currentColor"
                    strokeWidth="3.6"
                    clipPath={`url(#${maskId})`}
                />
                {mark !== 'none' && check(checkColor ?? 'currentColor')}
            </svg>
        )

    return (
        <svg
            viewBox="0 0 24 24"
            width={size}
            height={size}
            fill="currentColor"
            aria-hidden="true"
            {...props}
        >
            <mask id={maskId}>
                <g fill="white">
                    <circle cx="12" cy="12" r="8" />
                    {LOBE_CENTERS.map(([cx, cy]) => (
                        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4.4" />
                    ))}
                </g>
                {!checkColor && mark !== 'none' && check('black')}
            </mask>
            <rect width="24" height="24" mask={`url(#${maskId})`} />
            {checkColor && mark !== 'none' && check(checkColor)}
        </svg>
    )
}
