import { getBrandColor, type ShadeIndex } from '@/util/theme'

/**
 * Hand-picked buckets rather than a normalized scale - requested quick fix.
 * Each bucket covers member counts up to and including `max`.
 */
export const MEMBER_COUNT_BUCKETS = [
    { max: 20, label: '0–20', shade: 100 },
    { max: 40, label: '21–40', shade: 200 },
    { max: 110, label: '41–110', shade: 300 },
    { max: 220, label: '111–220', shade: 400 },
    { max: 340, label: '221–340', shade: 500 },
    { max: 500, label: '341–500', shade: 600 },
    { max: Infinity, label: '500+', shade: 700 },
] as const

/** A color range: counts up to and including `max` get `shade`. */
export interface CountBucket {
    max: number
    label: string
    shade: Exclude<ShadeIndex, 'DEFAULT'>
}

export function getMemberCountBucketColor(bucket: CountBucket) {
    return getBrandColor('mapBlue', bucket.shade)
}

export function getMemberCountColor(
    memberCount: number | undefined,
    buckets: readonly CountBucket[] = MEMBER_COUNT_BUCKETS
) {
    const count = memberCount ?? 0
    const bucket =
        buckets.find(({ max }) => count <= max) ?? buckets[buckets.length - 1]
    return getMemberCountBucketColor(bucket)
}

const SHADES: CountBucket['shade'][] = [100, 200, 300, 400, 500, 600, 700]

/**
 * Color ranges fitted to the actual counts: the boundaries are quantiles, so
 * each shade covers about the same number of states however big or small the
 * numbers are. States with no count get the lightest shade. Falls back to
 * fewer ranges when there aren't enough distinct values.
 */
export function buildCountBuckets(
    counts: readonly number[],
    /** Light to dark; defaults to the full palette. */
    shades: readonly CountBucket['shade'][] = SHADES
): CountBucket[] {
    const sorted = counts.filter((count) => count > 0).sort((a, b) => a - b)
    if (sorted.length === 0)
        return [{ max: Infinity, label: '0+', shade: shades[0] }]

    // Upper bounds for every shade but the darkest, deduplicated.
    const bounds: number[] = []
    for (let step = 1; step < shades.length; step++) {
        const index = Math.ceil((step / shades.length) * sorted.length) - 1
        const bound = sorted[Math.max(0, index)]
        if (bound > (bounds.at(-1) ?? 0) && bound < sorted[sorted.length - 1])
            bounds.push(bound)
    }

    // Spread whatever ranges there are across the full light-to-dark palette.
    const shadeFor = (index: number, total: number) =>
        shades[
            total === 1
                ? shades.length - 1
                : Math.round((index / (total - 1)) * (shades.length - 1))
        ]
    const total = bounds.length + 1

    return [
        ...bounds.map((max, index) => ({
            max,
            label: `${index === 0 ? 0 : bounds[index - 1] + 1}–${max}`,
            shade: shadeFor(index, total),
        })),
        {
            max: Infinity,
            label: `${(bounds.at(-1) ?? 0) + 1}+`,
            shade: shadeFor(total - 1, total),
        },
    ]
}

interface NominatimResponse {
    place_id: number
    licence: string
    lat: string
    lon: string
    class: string
    type: string
    place_rank: number
    importance: number
    addresstype: string
    name: string
    display_name: string
    boundingbox: string[]
}

export const zipToLatLong = async (zipcode: number) => {
    try {
        const url = `https://nominatim.openstreetmap.org/search?postalcode=${zipcode}–country=us–format=json`
        const response = await fetch(url)
        const data = (await response.json()) as NominatimResponse[]
        const { lat, lon } = data[0]
        return { lat, lon }
    } catch (error) {
        console.error('Error fetching location data:', error)
        return null
    }
}

/**
 * Upper bounds of each group but the last when `sorted` is split into `groups`
 * groups with the least spread inside each (Jenks natural breaks). Fine for a
 * few dozen values.
 */
function naturalBreaks(sorted: readonly number[], groups: number): number[] {
    const n = sorted.length
    const sums = [0]
    const squares = [0]
    for (const value of sorted) {
        sums.push(sums[sums.length - 1] + value)
        squares.push(squares[squares.length - 1] + value * value)
    }
    // Spread (sum of squared differences from the mean) of sorted[from..to].
    const spread = (from: number, to: number) => {
        const sum = sums[to + 1] - sums[from]
        return squares[to + 1] - squares[from] - (sum * sum) / (to - from + 1)
    }

    // best[g][end]: least spread putting sorted[0..end] into g + 1 groups;
    // start[g][end]: where the last of those groups begins.
    const best = [sorted.map((_, end) => spread(0, end))]
    const start: number[][] = [sorted.map(() => 0)]
    for (let g = 1; g < groups; g++) {
        best.push(sorted.map(() => Infinity))
        start.push(sorted.map(() => 0))
        for (let end = g; end < n; end++)
            for (let from = g; from <= end; from++) {
                const total = best[g - 1][from - 1] + spread(from, end)
                if (total < best[g][end]) {
                    best[g][end] = total
                    start[g][end] = from
                }
            }
    }

    const bounds: number[] = []
    let end = n - 1
    for (let g = groups - 1; g > 0; g--) {
        const from = start[g][end]
        bounds.unshift(sorted[from - 1])
        end = from - 1
    }
    return bounds
}

/**
 * Color ranges fitted to the values themselves: states are grouped where
 * there are natural gaps between amounts (one group per shade at most), so
 * close amounts share a shade and far-apart ones don't. Zero and missing
 * values aren't grouped; they fall in the lightest range.
 */
export function buildNaturalBuckets(
    values: readonly number[],
    shades: readonly CountBucket['shade'][]
): CountBucket[] {
    const sorted = values.filter((value) => value > 0).sort((a, b) => a - b)
    const groups = Math.min(shades.length, new Set(sorted).size)
    if (groups <= 1)
        return [
            { max: Infinity, label: '0+', shade: shades[shades.length - 1] },
        ]

    const bounds = naturalBreaks(sorted, groups)
    const shadeFor = (index: number) =>
        shades[Math.round((index / (groups - 1)) * (shades.length - 1))]
    const round = (value: number) => Math.round(value).toLocaleString()

    return [
        ...bounds.map((max, index) => ({
            max,
            label: `${index === 0 ? 0 : round(bounds[index - 1])}–${round(max)}`,
            shade: shadeFor(index),
        })),
        {
            max: Infinity,
            label: `${round(bounds[bounds.length - 1])}+`,
            shade: shadeFor(groups - 1),
        },
    ]
}
