import { parseErrorMessage } from './helpers'

export function loadErrorMessage(
    message: string,
    query: { isError: boolean; error: unknown }
): string | null {
    return query.isError
        ? `${message}: ${parseErrorMessage(query.error)}`
        : null
}

export function loadErrorDetail(query: {
    isError: boolean
    error: unknown
}): string | null {
    return query.isError ? parseErrorMessage(query.error) : null
}

// Data kept from the previous range belongs to a different period, so treat
// it as still loading instead of showing it as the new range's numbers.
export function isLoadingFreshData(query: {
    isError: boolean
    isPending: boolean
    isPlaceholderData: boolean
}): boolean {
    return !query.isError && (query.isPending || query.isPlaceholderData)
}
