'use client'

import styles from './stateMap.module.css'
import { MAP_CANVAS, STATE_SHAPES } from './stateShapes'
import { US_STATES } from '@/components/Map/constants'
import { getMemberCountColor } from '@/components/Map/util'
import { cn } from '@/util'
import { useFetch } from '@/util/hooks'
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import { zMapMemberCountsResponse } from 'pv-contracts/responses'
import { useState, type CSSProperties } from 'react'

export function StateGridMap() {
    const [hovered, setHovered] = useState<string | null>(null)
    const [selected, setSelected] = useState<string | null>(null)
    const { ready, onGet } = useFetch()

    const memberCountQuery = useQuery({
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

    const stateMemberCounts = memberCountQuery.data?.states
    const totalMemberCount = memberCountQuery.data?.total

    const toggle = (name: string) =>
        setSelected((current) => (current === name ? null : name))

    const describe = (name: string) =>
        `${stateMemberCounts?.[name] ?? 0} members`

    return (
        <div className={styles.wrapper}>
            <div
                className={styles.grid}
                style={{
                    aspectRatio: `${MAP_CANVAS.width} / ${MAP_CANVAS.height}`,
                }}
            >
                {STATE_SHAPES.map(
                    ({ name, abbr, path, x, y, width, height }) => {
                        const isSelected = selected === name

                        return (
                            <svg
                                key={name}
                                viewBox={`0 0 ${width} ${height}`}
                                preserveAspectRatio="none"
                                className={cn(
                                    styles.state,
                                    isSelected && styles.lifted
                                )}
                                style={
                                    {
                                        left: `${(x / MAP_CANVAS.width) * 100}%`,
                                        top: `${(y / MAP_CANVAS.height) * 100}%`,
                                        width: `${(width / MAP_CANVAS.width) * 100}%`,
                                        height: `${(height / MAP_CANVAS.height) * 100}%`,
                                        '--state-fill': getMemberCountColor(
                                            stateMemberCounts?.[name]
                                        ),
                                    } as CSSProperties
                                }
                            >
                                <path
                                    d={path}
                                    role="button"
                                    tabIndex={0}
                                    aria-label={name}
                                    aria-pressed={isSelected}
                                    className={styles.shape}
                                    onPointerEnter={() => setHovered(name)}
                                    onPointerLeave={() => setHovered(null)}
                                    onFocus={() => setHovered(name)}
                                    onBlur={() => setHovered(null)}
                                    onClick={() => toggle(name)}
                                    onKeyDown={(event) => {
                                        if (
                                            event.key !== 'Enter' &&
                                            event.key !== ' '
                                        )
                                            return
                                        event.preventDefault()
                                        toggle(name)
                                    }}
                                >
                                    <title>{`${name} (${abbr})`}</title>
                                </path>
                            </svg>
                        )
                    }
                )}
            </div>

            <p className={styles.readout} aria-live="polite">
                {selected && (
                    <>
                        <span className={styles.selected}>{selected}</span>
                        {`: ${describe(selected)}`}
                    </>
                )}
                {!selected && hovered && (
                    <>
                        {hovered}
                        {`: ${describe(hovered)}`}
                    </>
                )}
                {!selected &&
                    !hovered &&
                    `Total Members: ${totalMemberCount ?? 0}`}
            </p>
        </div>
    )
}
