import { US_STATES } from '@/components/Map/constants'
import { useFetch } from '@/util/hooks'
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import { zMapMemberCountsResponse } from 'pv-contracts/responses'

export function useMemberCounts() {
    const { ready, onGet } = useFetch()

    return useQuery({
        queryKey: ['/map/memberCounts'],
        queryFn: ready
            ? async ({ signal }) => {
                  const data = await onGet(
                      '/map/memberCounts',
                      zMapMemberCountsResponse,
                      { signal }
                  )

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
