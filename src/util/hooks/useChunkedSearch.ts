import { QueryParams, useFetch } from './useFetch'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { PaginatedResponse, zPaginatedResponse } from 'pv-contracts/responses'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import z from 'zod'

const DEFAULT_CHUNK_SIZE = 100
const RANGE_SETTLE_MS = 120
const CHUNK_STALE_MS = 60 * 1000
const EMPTY_RANGE = { start: 0, end: 0 }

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

function chunkSpan(range: RowRange, chunkSize: number) {
    const margin = Math.floor(chunkSize / 2)
    return {
        first: Math.floor(Math.max(0, range.start - margin) / chunkSize),
        last: Math.floor((range.end + margin) / chunkSize),
    }
}

export function useChunkedSearch<S extends z.ZodObject>(
    endpoint: string,
    schema: S,
    {
        search,
        chunkSize = DEFAULT_CHUNK_SIZE,
        countHint,
    }: { search: QueryParams; chunkSize?: number; countHint?: number }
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
    const appliedRange = useRef({ searchKey, ...EMPTY_RANGE })

    const chunkKey = useCallback(
        (page: number) => [endpoint, { ...search, limit: chunkSize, page }],
        [endpoint, search, chunkSize]
    )

    const fetchChunk = useCallback(
        (page: number, signal: AbortSignal) =>
            onGet(endpoint, zPaginatedResponse(schema), {
                query: { ...search, page, limit: chunkSize },
                signal,
            }),
        [onGet, endpoint, schema, search, chunkSize]
    )

    const { data: firstChunkCount } = useQuery({
        queryKey: chunkKey(0),
        queryFn: ({ signal }) => fetchChunk(0, signal),
        select: (data: PaginatedResponse<Row>) => data.count,
        enabled: false,
    })

    const count = firstChunkCount ?? countHint

    const visibleChunks = chunksInRange(
        range.searchKey === searchKey ? range : EMPTY_RANGE,
        count,
        chunkSize
    )
    const storedChunks = loaded.searchKey === searchKey ? loaded.chunks : []
    const firstVisible = visibleChunks[0]
    const lastVisible = visibleChunks[visibleChunks.length - 1]
    const lastChunk = Math.ceil((count ?? 0) / chunkSize) - 1
    const nearbyChunks = [firstVisible - 1, lastVisible + 1].filter(
        (page) => page >= 0 && page <= lastChunk
    )
    const chunks = [
        ...new Set([...storedChunks, ...visibleChunks, ...nearbyChunks]),
    ].sort((a, b) => a - b)
    const visibleSet = new Set(visibleChunks)

    useEffect(() => {
        if (chunks.length !== storedChunks.length)
            setLoaded({ searchKey, chunks })
    }, [chunks, storedChunks.length, searchKey])

    const pages = useQueries({
        queries: chunks.map((page) => ({
            queryKey: chunkKey(page),
            queryFn: ({ signal }: { signal: AbortSignal }) =>
                fetchChunk(page, signal),
            enabled: ready && visibleSet.has(page),
            staleTime: CHUNK_STALE_MS,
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
            const apply = () => {
                appliedRange.current = { searchKey, ...next }
                setRange({ searchKey, ...next })
            }
            const applied = appliedRange.current
            const from = chunkSpan(applied, chunkSize)
            const to = chunkSpan(next, chunkSize)
            const sameSearch = applied.searchKey === searchKey

            clearTimeout(settleTimer.current)
            if (sameSearch && from.first === to.first && from.last === to.last)
                return
            // Scrolling into the next chunk updates now; long jumps wait so passed-over chunks aren't fetched.
            if (
                sameSearch &&
                Math.abs(to.first - from.first) <= 1 &&
                Math.abs(to.last - from.last) <= 1
            )
                return apply()
            settleTimer.current = setTimeout(apply, RANGE_SETTLE_MS)
        },
        [searchKey, chunkSize]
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
    const visibleLoaded =
        count != null && visiblePages.every(({ data }) => data)

    useEffect(() => {
        if (!ready || !visibleLoaded) return
        for (const page of [firstVisible - 1, lastVisible + 1]) {
            if (page < 0 || page > lastChunk) continue
            void queryClient.prefetchQuery({
                queryKey: chunkKey(page),
                queryFn: ({ signal }) => fetchChunk(page, signal),
                staleTime: CHUNK_STALE_MS,
            })
        }
    }, [
        ready,
        visibleLoaded,
        firstVisible,
        lastVisible,
        lastChunk,
        queryClient,
        chunkKey,
        fetchChunk,
    ])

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
