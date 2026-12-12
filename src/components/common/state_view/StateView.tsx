import styles from './StateView.module.css'
import tagStyles from '@/components/common/navigation_stack/navigation_button/TagSection.module.css'
import { cn } from '@/util'
import type { IconType } from 'react-icons'

/*
 * How To Use:
 *
 * StateView is the centered empty / error message used by activity cards and
 * panel detail views. It fills its parent and centers its content.
 *
 *
 *
 * StateViewProps:
 * - icon: Icon in the round badge (neutral when empty, red on error).
 * - error: When set, shows the error view with this text as the reason.
 * - errorTitle: Title of the error view. Defaults to "Could not load".
 * - onRetry: Shows a Retry button in the error view.
 * - emptyTitle / emptyHint: Title and hint of the empty view.
 * - className: Additional CSS class (e.g. to lay it over other content).
 *
 *
 *
 * Example usage:
 *
 * import { StateView } from '@/components/common'
 *
 *
 * <StateView icon={FaUsers} emptyTitle="No user selected" />
 *
 * <StateView
 *     icon={FaUsers}
 *     error={parseErrorMessage(query.error)}
 *     errorTitle="Could not load user"
 *     onRetry={() => void query.refetch()}
 * />
 *
 */

export interface StateViewProps {
    icon?: IconType
    error?: string | null
    errorTitle?: string
    onRetry?: () => void
    emptyTitle?: string
    emptyHint?: string
    className?: string
}

export function StateView({
    icon: Icon,
    error,
    errorTitle = 'Could not load',
    onRetry,
    emptyTitle,
    emptyHint,
    className,
}: StateViewProps) {
    const hint = error ?? emptyHint

    return (
        <div
            className={cn(styles.state, className)}
            role={error ? 'alert' : 'status'}
        >
            {Icon && (
                <span
                    className={cn(
                        styles.stateIcon,
                        error
                            ? tagStyles.tagLabelLightRed
                            : styles.stateIconNeutral
                    )}
                    aria-hidden="true"
                >
                    <Icon size={18} />
                </span>
            )}
            <p
                className={cn(
                    styles.stateTitle,
                    error && styles.stateTitleError
                )}
            >
                {error ? errorTitle : emptyTitle}
            </p>
            {hint && <p className={styles.stateHint}>{hint}</p>}
            {error && onRetry && (
                <button
                    type="button"
                    className={styles.retry}
                    onClick={onRetry}
                >
                    Retry
                </button>
            )}
        </div>
    )
}
