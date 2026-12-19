import styles from './PositionBadge.module.css'
import { Badge } from '@/components/common/badge/Badge'
import { cn } from '@/util'

export function PositionBadge({
    className,
    plain,
}: {
    className?: string
    plain?: boolean
}) {
    return (
        <Badge
            shape="continuous"
            role="img"
            aria-label="Progressive Victory"
            className={cn(styles.badge, !plain && styles.filled, className)}
            cutout={{ src: '/images/Logo_White.svg', className: styles.logo }}
        />
    )
}
