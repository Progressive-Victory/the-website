import { parseUsSvgMap, US_MAP_SVG_URL } from './usSvgShapes'
import { useQuery } from '@tanstack/react-query'

/** Downloads and parses the US map SVG once; it never changes while the app runs. */
export function useUsMap() {
    return useQuery({
        queryKey: [US_MAP_SVG_URL],
        queryFn: async ({ signal }) => {
            const response = await fetch(US_MAP_SVG_URL, { signal })
            if (!response.ok)
                throw new Error(`Couldn't load the US map (${response.status})`)
            return parseUsSvgMap(await response.text())
        },
        staleTime: Infinity,
        gcTime: Infinity,
    })
}
