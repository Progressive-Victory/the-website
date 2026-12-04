import { getBrandColor } from '@/util/theme'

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

export function getMemberCountBucketColor(
    bucket: (typeof MEMBER_COUNT_BUCKETS)[number]
) {
    return getBrandColor('mapBlue', bucket.shade)
}

export function getMemberCountColor(memberCount: number | undefined) {
    const count = memberCount ?? 0
    const bucket =
        MEMBER_COUNT_BUCKETS.find(({ max }) => count <= max) ??
        MEMBER_COUNT_BUCKETS[MEMBER_COUNT_BUCKETS.length - 1]
    return getMemberCountBucketColor(bucket)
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
