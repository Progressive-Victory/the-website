import { QueryParams, useFetch } from './useFetch'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { PaginatedResponse, zPaginatedResponse } from 'pv-contracts/responses'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import z from 'zod'

const DEFAULT_CHUNK_SIZE = 100
const RANGE_SETTLE_MS = 120
const EMPTY_RANGE = { start: 0, end: 0 }
const SORT_PARAMS = new Set(['sort', 'sortField'])

export interface RowRange {
    start: number
    end: number
}

function chunksInRange(
    range: RowRange,
    count: number | undefined,
    chunkSize: number
) {
    if (count == null) return [0]

    const margin = Math.floor(chunkSize / 2)
    const start = Math.max(0, range.start - margin)
    const end = Math.min(count, range.end + margin)
    if (end <= start) return [0]

    const first = Math.floor(start / chunkSize)
    const last = Math.floor((end - 1) / chunkSize)
    return Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

export function useChunkedSearch<S extends z.ZodObject>(
    endpoint: string,
    schema: S,
    {
        search,
        chunkSize = DEFAULT_CHUNK_SIZE,
    }: { search: QueryParams; chunkSize?: number }
) {
    type Row = z.infer<S>

    const { ready, onGet } = useFetch()
    const queryClient = useQueryClient()
    const searchKey = JSON.stringify(search)

    const [range, setRange] = useState({ searchKey, ...EMPTY_RANGE })
    const [loaded, setLoaded] = useState({ searchKey, chunks: [0] })
    const [lastSettled, setLastSettled] = useState<{
        rows: (Row | undefined)[]
        count: number
    } | null>(null)
    const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

    const chunkKey = useCallback(
        (page: number) => [endpoint, { ...search, limit: chunkSize, page }],
        [endpoint, search, chunkSize]
    )

    // Matches limit-1 count queries elsewhere, so a cached count sizes the table early
    const countQuery = useMemo(
        () => ({
            ...Object.fromEntries(
                Object.entries(search).filter(([key]) => !SORT_PARAMS.has(key))
            ),
            limit: 1,
        }),
        [search]
    )
    const countHint = useQuery({
        queryKey: [endpoint, countQuery],
        queryFn: ({ signal }) =>
            onGet(endpoint, zPaginatedResponse(schema), {
                query: { ...countQuery, page: 0 },
                signal,
            }),
        enabled: false,
    }).data?.count

    const count =
        queryClient.getQueryData<PaginatedResponse<Row>>(chunkKey(0))?.count ??
        countHint

    const visibleChunks = chunksInRange(
        range.searchKey === searchKey ? range : EMPTY_RANGE,
        count,
        chunkSize
    )
    const storedChunks = loaded.searchKey === searchKey ? loaded.chunks : []
    const chunks = [...new Set([...storedChunks, ...visibleChunks])].sort(
        (a, b) => a - b
    )
    const visibleSet = new Set(visibleChunks)

    useEffect(() => {
        if (chunks.length !== storedChunks.length)
            setLoaded({ searchKey, chunks })
    }, [chunks, storedChunks.length, searchKey])

    const pages = useQueries({
        queries: chunks.map((page) => ({
            queryKey: chunkKey(page),
            queryFn: ({ signal }: { signal: AbortSignal }) =>
                onGet(endpoint, zPaginatedResponse(schema), {
                    query: { ...search, page, limit: chunkSize },
                    signal,
                }),
            enabled: ready && visibleSet.has(page),
        })),
        combine: (results) =>
            results.map((result, index) => ({
                page: chunks[index],
                data: result.data,
                error: result.error,
                isFetching: result.isFetching,
            })),
    })

    const rows = useMemo(() => {
        const total = count ?? 0
        const next: (Row | undefined)[] = Array.from(
            { length: total },
            () => undefined
        )
        for (const { page, data } of pages) {
            data?.data.forEach((row, offset) => {
                const position = page * chunkSize + offset
                if (position < total) next[position] = row
            })
        }
        return next
    }, [pages, count, chunkSize])

    useEffect(() => {
        if (count != null) setLastSettled({ rows, count })
    }, [rows, count])

    useEffect(() => () => clearTimeout(settleTimer.current), [])

    const onVisibleRangeChange = useCallback(
        (next: RowRange) => {
            clearTimeout(settleTimer.current)
            settleTimer.current = setTimeout(
                () => setRange({ searchKey, ...next }),
                RANGE_SETTLE_MS
            )
        },
        [searchKey]
    )

    const refetch = () =>
        visibleChunks.forEach(
            (page) =>
                void queryClient.refetchQueries({
                    queryKey: chunkKey(page),
                    exact: true,
                })
        )

    const visiblePages = pages.filter(({ page }) => visibleSet.has(page))
    const isPlaceholderData = count == null && lastSettled != null

    return {
        rows: isPlaceholderData ? lastSettled.rows : rows,
        count: count ?? lastSettled?.count,
        searchKey,
        isPending: count == null && lastSettled == null,
        isPlaceholderData,
        isFetching: visiblePages.some(({ isFetching }) => isFetching),
        error: visiblePages.find(({ error }) => error)?.error ?? null,
        refetch,
        onVisibleRangeChange,
    }
}
