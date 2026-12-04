import { US_STATES } from '@/components/Map/constants'
import { useFetch } from '@/util/hooks'
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import {
    zMapMemberCountsResponse,
    type MapMemberCountsResponse,
} from 'pv-contracts/responses'
import z from 'zod'

/** Per-state counts for the map, keyed by both state code and state name. */
export type StateCounts = MapMemberCountsResponse

/** Fetches `{ states, total }` counts from `path` and adds state-name keys. */
function useStateCounts(
    path: string,
    enabled: boolean,
    query?: { forms?: string[] }
) {
    const { ready, onGet } = useFetch()

    return useQuery({
        queryKey: [path, query ?? null],
        queryFn:
            ready && enabled
                ? async ({ signal }) => {
                      const data = await onGet(path, zMapMemberCountsResponse, {
                          query,
                          signal,
                      })

                      data.states = US_STATES.reduce((map, state) => {
                          map[state.name] = map[state.code]
                          return map
                      }, data.states)

                      return data
                  }
                : skipToken,
        placeholderData: keepPreviousData,
    })
}

/** Members per state. Pass `enabled: false` when the map is given other counts. */
export function useMemberCounts(enabled = true) {
    return useStateCounts('/map/memberCounts', enabled)
}

/**
 * ActBlue donors per state, all time. With `forms`, only donors who gave
 * through one of them (empty means all donors).
 */
export function useDonorCounts(forms: string[] = []) {
    return useStateCounts(
        '/actblue/fundraising/donor-states',
        true,
        forms.length > 0 ? { forms } : undefined
    )
}

/** Lower-case letters only, so "New York", "new-york" and "newyork" match. */
const normalizeStateName = (value: string) =>
    value.toLowerCase().replace(/[^a-z]/g, '')

const zMemberRefcodeCountsResponse = zMapMemberCountsResponse.extend({
    monthlyPledged: z.record(z.string(), z.number()),
    donors: z.record(z.string(), z.int()),
})

/** Refcode counts, plus monthly pledges and unique donors per state code. */
export type MemberRefcodeCounts = StateCounts & {
    monthlyPledged: Record<string, number>
    donors: Record<string, number>
}

const STATE_BY_NAME = new Map(
    US_STATES.map((state) => [normalizeStateName(state.name), state])
)

/**
 * Recurring pvmember donations per state refcode they were made with (all, or
 * only active or inactive ones: paid in the last 40 days). The form's refcode
 * is a state name, which decides the state, not where the donor lives.
 * Refcodes that aren't a state name are left out.
 */
export type MemberStatusFilter = 'active' | 'inactive' | 'all'

export function useMemberRefcodeCounts(
    status: MemberStatusFilter,
    enabled = true
) {
    const { ready, onGet } = useFetch()
    const path = '/actblue/fundraising/member-refcodes'

    return useQuery({
        queryKey: [path, status],
        queryFn:
            ready && enabled
                ? async ({ signal }): Promise<MemberRefcodeCounts> => {
                      const data = await onGet(
                          path,
                          zMemberRefcodeCountsResponse,
                          {
                              query: status === 'all' ? {} : { status },
                              signal,
                          }
                      )

                      const states: Record<string, number> = {}
                      const monthlyPledged: Record<string, number> = {}
                      const donors: Record<string, number> = {}
                      let total = 0
                      for (const [refcode, count] of Object.entries(
                          data.states
                      )) {
                          const state = STATE_BY_NAME.get(
                              normalizeStateName(refcode)
                          )
                          if (!state) continue
                          states[state.code] = (states[state.code] ?? 0) + count
                          states[state.name] = states[state.code]
                          monthlyPledged[state.code] =
                              (monthlyPledged[state.code] ?? 0) +
                              (data.monthlyPledged[refcode] ?? 0)
                          donors[state.code] =
                              (donors[state.code] ?? 0) +
                              (data.donors[refcode] ?? 0)
                          total += count
                      }

                      return { states, total, monthlyPledged, donors }
                  }
                : skipToken,
        placeholderData: keepPreviousData,
    })
}
