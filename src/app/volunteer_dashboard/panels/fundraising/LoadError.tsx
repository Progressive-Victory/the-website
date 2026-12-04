import styles from './page.module.css'

export function LoadError({
    message,
    onRetry,
}: {
    message: string | null
    onRetry: () => void
}) {
    if (!message) return null

    return (
        <div role="alert" className={styles.loadError}>
            <span>{message}</span>
            <button
                type="button"
                className={styles.retryButton}
                onClick={onRetry}
            >
                Retry
            </button>
        </div>
    )
}
