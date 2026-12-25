'use client'

import {
    DropdownMenu,
    DropdownMenuHeader,
    DropdownMenuItem,
    DropdownMenuList,
    DropdownMenuOptions,
    DropdownMenuRadioGroup,
} from '@/components/common'
import type { FilterTagConfig } from '@/components/common/panel/sidebar_list/filter_tags'
import { stateOptions } from '@/models'
import { DOT_SEPARATOR } from '@/util'
import {
    ElectionStatus,
    Endorsement,
    EndorsementType,
    InitiativeType,
} from 'pv-contracts/data'
import { useMemo, useState } from 'react'
import {
    FaCalendarAlt,
    FaClipboard,
    FaCog,
    FaEye,
    FaEyeSlash,
    FaMapMarkerAlt,
    FaThumbsDown,
    FaThumbsUp,
    FaUserTie,
    FaVoteYea,
} from 'react-icons/fa'
import { FaClipboardUser } from 'react-icons/fa6'

export const initiativeLevelOptions = [
    { value: InitiativeType.National, label: 'National Initiative' },
    { value: InitiativeType.State, label: 'State Initiative' },
    { value: InitiativeType.None, label: 'No Initiative' },
]

export const endorsementLevelOptions = [
    { value: EndorsementType.PVPledge, label: 'PV Pledge' },
    { value: EndorsementType.Endorsement, label: 'Endorsement' },
    { value: EndorsementType.Recommendation, label: 'Recommendation' },
    { value: EndorsementType.Unendorsed, label: 'Unendorsed' },
    { value: EndorsementType.None, label: 'No Endorsement' },
]

const endorsementLevelFilterLabels = new Map([
    [EndorsementType.Endorsement, 'Endorsed'],
    [EndorsementType.Recommendation, 'Recommended'],
    [EndorsementType.None, 'Not Endorsed'],
])

const endorsementLevelFilterOptions = endorsementLevelOptions.map((option) => ({
    ...option,
    label: endorsementLevelFilterLabels.get(option.value) ?? option.label,
}))

const getFilterIcon = (
    selectedState: string | null,
    selectedYear: number | null,
    selectedIsPvMember: boolean | null,
    selectedIsIncumbent: boolean | null
) => {
    if (selectedState) return <FaMapMarkerAlt />
    if (selectedYear) return <FaCalendarAlt />
    if (selectedIsPvMember !== null) return <FaClipboardUser />
    if (selectedIsIncumbent !== null) return <FaUserTie />
    return <FaCog />
}

export const electionStatusOptions = [
    { value: ElectionStatus.Elected, label: 'Elected' },
    { value: ElectionStatus.WonPrimary, label: 'Won Primary' },
    { value: ElectionStatus.UpcomingPrimary, label: 'Upcoming' },
    { value: ElectionStatus.LostGeneral, label: 'Lost General' },
    { value: ElectionStatus.LostPrimary, label: 'Lost Primary' },
    { value: ElectionStatus.DroppedOut, label: 'Dropped Out' },
    { value: ElectionStatus.NoElection, label: 'No Election' },
]

const stateNames = new Map(
    stateOptions.map((option) => [option.value, option.label])
)

const thumbsDownLevels = new Set([
    EndorsementType.Recommendation,
    EndorsementType.Unendorsed,
    EndorsementType.None,
])

const yesNoOptions = [
    { value: true, label: 'Yes' },
    { value: false, label: 'No' },
]

const publishedOptions = [
    { value: true, label: 'Published' },
    { value: false, label: 'Not Published' },
]

const toOptionKey = (value: boolean | null) =>
    value === null ? null : String(value)

function getElectionYears(endorsement: Endorsement) {
    return [endorsement.primaryElectionDate, endorsement.generalElectionDate]
        .filter((date): date is Date => date != null)
        .map((date) => date.getUTCFullYear())
}

interface EndorsementFilters {
    state: string | null
    year: number | null
    isPvMember: boolean | null
    isIncumbent: boolean | null
    isPublished: boolean | null
    endorsementLevel: EndorsementType | null
    electionStatus: ElectionStatus | null
    initiativeLevel: InitiativeType | null
}

function matchesFilterTag(
    endorsement: Endorsement,
    tag: string,
    filters: EndorsementFilters
) {
    switch (tag) {
        case 'endorsement_level':
            return (
                filters.endorsementLevel === null ||
                endorsement.endorsementLevel === filters.endorsementLevel
            )
        case 'endorsement_status':
            return (
                filters.electionStatus === null ||
                endorsement.electionStatus === filters.electionStatus
            )
        case 'published':
            return (
                filters.isPublished === null ||
                endorsement.endorsementPublished === filters.isPublished
            )
        case 'initiative_level':
            return (
                filters.initiativeLevel === null ||
                endorsement.initiativeLevel === filters.initiativeLevel
            )
        case 'all':
            if (
                filters.isPvMember !== null &&
                endorsement.isPvMember !== filters.isPvMember
            )
                return false
            if (
                filters.isIncumbent !== null &&
                endorsement.incumbent !== filters.isIncumbent
            )
                return false
            if (filters.state !== null && endorsement.state !== filters.state)
                return false
            if (
                filters.year !== null &&
                !getElectionYears(endorsement).includes(filters.year)
            )
                return false
            return true
        default:
            return true
    }
}

function optionDropdown<T>(
    options: { value: T; label: string }[],
    selected: T | null,
    onSelect: (value: T | null) => void
) {
    return (
        <DropdownMenu narrowLayoutMode="trigger" align="start">
            <DropdownMenuHeader title="Filter by" />
            <DropdownMenuList>
                <DropdownMenuItem
                    checked={selected === null}
                    onSelect={() => onSelect(null)}
                >
                    All
                </DropdownMenuItem>
                {options.length > 0 && (
                    <DropdownMenuRadioGroup
                        value={selected === null ? undefined : String(selected)}
                        onValueChange={(next) =>
                            onSelect(
                                options.find(
                                    (option) => String(option.value) === next
                                )?.value ?? null
                            )
                        }
                    >
                        {options.map((option) => (
                            <DropdownMenuItem
                                key={String(option.value)}
                                type="radio"
                                value={String(option.value)}
                            >
                                {option.label}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuRadioGroup>
                )}
            </DropdownMenuList>
        </DropdownMenu>
    )
}

export function useEndorsementFilters(endorsements: Endorsement[]) {
    const [activeTag, setActiveTag] = useState('all')
    const [selectedState, setSelectedState] = useState<string | null>(null)
    const [selectedYear, setSelectedYear] = useState<number | null>(null)
    const [selectedIsPvMember, setSelectedIsPvMember] = useState<
        boolean | null
    >(null)
    const [selectedIsIncumbent, setSelectedIsIncumbent] = useState<
        boolean | null
    >(null)
    const [selectedEndorsementLevel, setSelectedEndorsementLevel] =
        useState<EndorsementType | null>(null)
    const [selectedElectionStatus, setSelectedElectionStatus] =
        useState<ElectionStatus | null>(null)
    const [selectedIsPublished, setSelectedIsPublished] = useState<
        boolean | null
    >(null)
    const [selectedInitiativeLevel, setSelectedInitiativeLevel] =
        useState<InitiativeType | null>(null)

    const electionYears = useMemo(() => {
        const years = new Set<number>()
        for (const endorsement of endorsements)
            for (const year of getElectionYears(endorsement)) years.add(year)
        return [...years].sort((a, b) => b - a)
    }, [endorsements])

    const selectedStateLabel = stateNames.get(selectedState ?? '')
    const selectedMemberLabel =
        selectedIsPvMember === null
            ? null
            : selectedIsPvMember
              ? 'Members'
              : 'Non-Members'
    const selectedIncumbentLabel =
        selectedIsIncumbent === null
            ? null
            : selectedIsIncumbent
              ? 'Incumbents'
              : 'Challengers'
    const selectedFilterLabel =
        [
            selectedStateLabel,
            selectedYear,
            selectedMemberLabel,
            selectedIncumbentLabel,
        ]
            .filter(Boolean)
            .join(` ${DOT_SEPARATOR} `) || 'More'

    const selectedFilterIcon = getFilterIcon(
        selectedState,
        selectedYear,
        selectedIsPvMember,
        selectedIsIncumbent
    )

    const clearMoreFilters = () => {
        setSelectedState(null)
        setSelectedYear(null)
        setSelectedIsPvMember(null)
        setSelectedIsIncumbent(null)
    }

    const tags: FilterTagConfig[] = [
        {
            key: 'endorsement_level',
            label:
                endorsementLevelFilterOptions.find(
                    (option) => option.value === selectedEndorsementLevel
                )?.label ?? 'All Endorsements',
            icon:
                selectedEndorsementLevel !== null &&
                thumbsDownLevels.has(selectedEndorsementLevel) ? (
                    <FaThumbsDown />
                ) : (
                    <FaThumbsUp />
                ),
            color: '#5997E0',
            width: '11.65rem',
            menu: optionDropdown(
                endorsementLevelFilterOptions,
                selectedEndorsementLevel,
                setSelectedEndorsementLevel
            ),
        },
        {
            key: 'endorsement_status',
            label:
                electionStatusOptions.find(
                    (option) => option.value === selectedElectionStatus
                )?.label ?? 'Election Status',
            icon: <FaVoteYea />,
            color: '#62A46C',
            width: '11.65rem',
            menu: optionDropdown(
                electionStatusOptions,
                selectedElectionStatus,
                setSelectedElectionStatus
            ),
        },
        {
            key: 'initiative_level',
            label:
                initiativeLevelOptions.find(
                    (option) => option.value === selectedInitiativeLevel
                )?.label ?? 'Initiatives',
            icon: <FaClipboard />,
            color: '#7674B3',
            width: '11.65rem',
            menu: optionDropdown(
                initiativeLevelOptions,
                selectedInitiativeLevel,
                setSelectedInitiativeLevel
            ),
        },
        {
            key: 'published',
            label:
                publishedOptions.find(
                    (option) => option.value === selectedIsPublished
                )?.label ?? 'Visibility',
            icon: selectedIsPublished === false ? <FaEyeSlash /> : <FaEye />,
            color: '#C65882',
            width: '11.65rem',
            menu: optionDropdown(
                publishedOptions,
                selectedIsPublished,
                setSelectedIsPublished
            ),
        },
        {
            key: 'all',
            label: selectedFilterLabel,
            icon: selectedFilterIcon,
            color: '#3A3A3C',
            width: '8.4rem',
            menu: (
                <DropdownMenu narrowLayoutMode="trigger">
                    <DropdownMenuHeader title="Filter by" />
                    <DropdownMenuList>
                        <DropdownMenuOptions
                            label="PV Member"
                            icon={<FaClipboardUser />}
                            options={yesNoOptions}
                            value={toOptionKey(selectedIsPvMember)}
                            getKey={(option) => String(option.value)}
                            getLabel={(option) => option.label}
                            onChange={(option) => {
                                clearMoreFilters()
                                setSelectedIsPvMember(option?.value ?? null)
                            }}
                        />
                        <DropdownMenuOptions
                            label="Incumbent"
                            icon={<FaUserTie />}
                            options={yesNoOptions}
                            value={toOptionKey(selectedIsIncumbent)}
                            getKey={(option) => String(option.value)}
                            getLabel={(option) => option.label}
                            onChange={(option) => {
                                clearMoreFilters()
                                setSelectedIsIncumbent(option?.value ?? null)
                            }}
                        />
                        <DropdownMenuOptions
                            label="State"
                            icon={<FaMapMarkerAlt />}
                            options={stateOptions}
                            value={selectedState}
                            getKey={(state) => state.value}
                            getLabel={(state) => state.label}
                            onChange={(state) => {
                                clearMoreFilters()
                                setSelectedState(state?.value ?? null)
                            }}
                        />
                        <DropdownMenuOptions
                            label="Year"
                            icon={<FaCalendarAlt />}
                            options={electionYears}
                            value={selectedYear}
                            getKey={(year) => year}
                            getLabel={(year) => year}
                            onChange={(year) => {
                                clearMoreFilters()
                                setSelectedYear(year ?? null)
                            }}
                        />
                    </DropdownMenuList>
                </DropdownMenu>
            ),
        },
    ]

    const filteredEndorsements = endorsements.filter((endorsement) =>
        matchesFilterTag(endorsement, activeTag, {
            state: selectedState,
            year: selectedYear,
            isPvMember: selectedIsPvMember,
            isIncumbent: selectedIsIncumbent,
            endorsementLevel: selectedEndorsementLevel,
            electionStatus: selectedElectionStatus,
            isPublished: selectedIsPublished,
            initiativeLevel: selectedInitiativeLevel,
        })
    )

    return { tags, activeTag, setActiveTag, filteredEndorsements }
}
