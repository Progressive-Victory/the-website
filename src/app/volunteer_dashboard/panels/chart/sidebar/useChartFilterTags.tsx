import type { Position } from '../api/domain/chart.types'
import {
    DropdownMenu,
    DropdownMenuHeader,
    DropdownMenuItem,
    DropdownMenuList,
    DropdownMenuOptions,
} from '@/components/common'
import type { SidebarFilterTagsConfig } from '@/components/common/panel/sidebar_list/filter_tags'
import { stateOptions } from '@/models'
import { DOT_SEPARATOR, parseErrorMessage } from '@/util'
import { usePaginatedSearch } from '@/util/hooks'
import { zRole, type Role } from 'pv-contracts/data'
import { useState } from 'react'
import {
    FaUsers,
    FaBirthdayCake,
    FaMapMarkerAlt,
    FaSitemap,
    FaUserShield,
} from 'react-icons/fa'
import { FaClipboardUser, FaObjectGroup, FaCodeMerge } from 'react-icons/fa6'
import { MdVerified } from 'react-icons/md'

const currentYear = new Date().getFullYear()
const birthYears = Array.from(
    { length: currentYear - 1899 },
    (_, index) => currentYear - index
)

export function useChartFilterTags(
    positions: Position[]
): SidebarFilterTagsConfig {
    const [activeTag, setActiveTag] = useState('all')
    const [state, setState] = useState<string>()
    const [birthYear, setBirthYear] = useState<number>()
    const [position, setPosition] = useState<Position>()
    const [role, setRole] = useState<Role>()
    const { query: rolesQuery } = usePaginatedSearch('/roles', zRole, {
        search: { limit: 50 },
        all: true,
    })

    const filterLabel =
        [
            stateOptions.find((option) => option.value === state)?.label,
            birthYear,
            position?.name,
            role?.name,
        ]
            .filter(Boolean)
            .join(` ${DOT_SEPARATOR} `) || 'All Items'
    const filterIcon = state ? (
        <FaMapMarkerAlt />
    ) : birthYear ? (
        <FaBirthdayCake />
    ) : position ? (
        <FaSitemap />
    ) : role ? (
        <FaUserShield />
    ) : (
        <FaUsers />
    )
    const tags: SidebarFilterTagsConfig['tags'] = [
        {
            key: 'positions',
            label: 'Positions',
            icon: <FaClipboardUser />,
            color: '#5997E0',
            width: '11.65rem',
        },
        {
            key: 'groups',
            label: 'Groups',
            icon: <FaObjectGroup />,
            color: '#62A46C',
            width: '11.65rem',
        },
        {
            key: 'lines',
            label: 'Lines',
            icon: <FaCodeMerge />,
            color: '#7674B3',
            width: '11.65rem',
        },
        {
            key: 'all',
            label: filterLabel,
            icon: filterIcon,
            color: '#3A3A3C',
            width: '8.4rem',
            menu: (
                <DropdownMenu narrowLayoutMode="trigger">
                    <DropdownMenuHeader title="Filter by" />
                    <DropdownMenuList>
                        <DropdownMenuItem icon={<MdVerified />}>
                            Verified
                        </DropdownMenuItem>
                        <DropdownMenuOptions
                            label="Age"
                            icon={<FaBirthdayCake />}
                            options={birthYears}
                            value={birthYear}
                            getKey={(year) => year}
                            getLabel={(year) => year}
                            onChange={(year) => {
                                setState(undefined)
                                setPosition(undefined)
                                setBirthYear(year)
                            }}
                        />
                        <DropdownMenuOptions
                            label="State"
                            icon={<FaMapMarkerAlt />}
                            options={stateOptions}
                            value={state}
                            getKey={(option) => option.value}
                            getLabel={(option) => option.label}
                            onChange={(option) => {
                                setBirthYear(undefined)
                                setPosition(undefined)
                                setState(option?.value)
                            }}
                        />
                        <DropdownMenuOptions
                            label="Position"
                            icon={<FaSitemap />}
                            options={positions}
                            emptyMessage="No positions available"
                            value={position?.id}
                            getKey={(option) => option.id}
                            getLabel={(option) => option.name}
                            onChange={(option) => {
                                setBirthYear(undefined)
                                setState(undefined)
                                setPosition(option)
                            }}
                        />
                        {rolesQuery.error && (
                            <p role="alert">
                                {parseErrorMessage(rolesQuery.error)}
                            </p>
                        )}
                        <DropdownMenuOptions
                            label="Role"
                            icon={<FaUserShield />}
                            options={rolesQuery.data?.data ?? []}
                            emptyMessage="No roles available"
                            value={role?.id}
                            getKey={(option) => option.id}
                            getLabel={(option) => option.name}
                            onChange={setRole}
                        />
                    </DropdownMenuList>
                </DropdownMenu>
            ),
        },
    ]

    return { tags, activeTag, onChange: setActiveTag }
}
