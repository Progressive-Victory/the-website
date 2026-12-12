import { ActivityCard } from '../ActivityCard'
import { ActivityCardCustomBody } from '../content_types/CustomBody'
import styles from './DonorMapActivity.module.css'
import { SMALL_STATE_CALLOUTS } from '@/app/state_map/StateCallouts'
import {
    StateGridMap,
    type StateMapReadout,
} from '@/app/state_map/StateGridMap'
import { withScaledMainland } from '@/app/state_map/usSvgShapes'
import {
    useDonorCounts,
    useMemberRefcodeCounts,
    type MemberRefcodeCounts,
    type MemberStatusFilter,
} from '@/app/state_map/useMemberCounts'
import { useUsMap } from '@/app/state_map/useUsMap'
import { useChartFormOptions } from '@/app/volunteer_dashboard/panels/fundraising/fundraising.helpers'
import { US_STATES } from '@/components/Map/constants'
import {
    buildCountBuckets,
    buildNaturalBuckets,
    getMemberCountColor,
    type CountBucket,
} from '@/components/Map/util'
import skeleton from '@/components/common/Skeleton.module.css'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuHeader,
    DropdownMenuItem,
    DropdownMenuList,
} from '@/components/common/dropdown'
import { MultiSelectFilter } from '@/components/common/multi_select_filter/MultiSelectFilter'
import { cn, loadErrorDetail } from '@/util'
import { getBrandColor } from '@/util/theme'
import { useMemo, useState } from 'react'
import { FaMapLocationDot } from 'react-icons/fa6'

/** Row slots to match: Recent Contributions and Top Forms show 5 rows. */
const MAP_CARD_ROWS = 5

/** Held at the card's left edge while the rest of the map sits right. */
const PINNED_LEFT = ['AK', 'HI', 'PR']

/**
 * The lower 48 drawn bigger and a little to the right, filling the height the
 * inset row (Alaska, Hawaii, Puerto Rico) used to leave empty beside it. Texas
 * still clears Puerto Rico; the insets don't move.
 */
const MAINLAND_LAYOUT = { scale: 1.13, shiftX: 0.06 }

const MEMBER_TOTAL_LABELS = {
    active: 'Recurring Donations',
    all: 'Recurring',
    inactive: 'Inactive Recurring',
} as const

/** What the map shows. */
type MapView =
    { mode: 'donors' } | { mode: 'members'; status: MemberStatusFilter }

const VIEW_OPTIONS: { view: MapView; label: string }[] = [
    { view: { mode: 'donors' }, label: 'Donors' },
    { view: { mode: 'members', status: 'active' }, label: 'State Refcodes' },
]

const sameView = (a: MapView, b: MapView) =>
    a.mode === b.mode &&
    (a.mode === 'donors' || a.status === (b as typeof a).status)

/**
 * State Refcodes colors, shaded by each state's total monthly pledges. States
 * with no active recurring donations get the lightest shade. States pledging
 * up to `HIGHLIGHT_MONTHLY_PLEDGED` a month share the next four blues; states
 * above it share the two darkest, each scale fitted to its own states.
 */
const NO_DONATIONS_COLOR = getBrandColor('mapBlue', 100)

// Starts one above the no-donations shade, so any active donation shows.
const REFCODE_SHADES = [200, 300, 400, 500] as const
const HIGHLIGHTED_SHADES = [600, 700] as const

const HIGHLIGHT_MONTHLY_PLEDGED = 1000

const isHighlighted = (
    monthlyPledged: Record<string, number> | undefined,
    code: string
) => (monthlyPledged?.[code] ?? 0) > HIGHLIGHT_MONTHLY_PLEDGED

function refcodeColorFor(counts: MemberRefcodeCounts | undefined) {
    const pledged = counts?.monthlyPledged ?? {}
    // Grouped by natural gaps in the dollar amounts, separately for states up
    // to the threshold and states above it.
    const bucketsFor = (
        highlighted: boolean,
        shades: readonly CountBucket['shade'][]
    ) =>
        buildNaturalBuckets(
            US_STATES.filter(
                ({ code }) => isHighlighted(pledged, code) === highlighted
            ).map(({ code }) => pledged[code] ?? 0),
            shades
        )
    const buckets = bucketsFor(false, REFCODE_SHADES)
    const highlightedBuckets = bucketsFor(true, HIGHLIGHTED_SHADES)

    return (count: number | undefined, abbr: string) => {
        if (!count) return NO_DONATIONS_COLOR
        return getMemberCountColor(
            pledged[abbr] ?? 0,
            isHighlighted(pledged, abbr) ? highlightedBuckets : buckets
        )
    }
}

const STATE_CODE_BY_NAME = new Map(
    US_STATES.map(({ name, code }) => [name, code])
)

const formatMonthly = (dollars: number) =>
    `${dollars.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
    })}/mo`

/**
 * A per-state figure for what the readout shows: the hovered or selected
 * state's, or every state's added up.
 */
function stateTotalFor(
    values: Record<string, number> | undefined,
    stateName: string | undefined
) {
    if (!values) return undefined
    const code = stateName ? STATE_CODE_BY_NAME.get(stateName) : undefined
    if (code) return values[code] ?? 0
    return Object.values(values).reduce((sum, value) => sum + value, 0)
}

const describeView = (view: MapView) =>
    view.mode === 'donors'
        ? { title: 'Donor Map', totalLabel: 'Total Donors' }
        : { title: 'Refcode Map', totalLabel: MEMBER_TOTAL_LABELS[view.status] }

/**
 * "Map Options": Donors, or active recurring pvmember donations by State
 * Refcode.
 */
function MapModeMenu({
    view,
    onChange,
}: {
    view: MapView
    onChange: (view: MapView) => void
}) {
    return (
        <div className={styles.mapModeControl}>
            <DropdownButton
                type="button"
                label="Map Options"
                buttonVariant="minimal"
                menu={
                    <DropdownMenu className={styles.mapModeMenu}>
                        <DropdownMenuHeader title="Map Shows" />
                        <DropdownMenuList>
                            {VIEW_OPTIONS.map((option) => (
                                <DropdownMenuItem
                                    key={option.label}
                                    checked={sameView(option.view, view)}
                                    onSelect={() => onChange(option.view)}
                                >
                                    {option.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuList>
                    </DropdownMenu>
                }
            />
        </div>
    )
}

/**
 * An activity card with a map as its body instead of rows, toggling between
 * where donors are (all time, filterable by form) and recurring pvmember
 * donations (all, active or inactive) by the state refcode they were made with. It's as
 * tall as the list cards (the same row slots, with the map over them), and the
 * map scales to fit, left-aligned, with the small northeastern states labelled
 * by callouts on its right.
 * The count (total, or the hovered or selected state) sits in the
 * footer, where the list cards have their "View all" row.
 */
export function DonorMapActivity() {
    const usMapQuery = useUsMap()
    // Its own form filter, separate from the chart's. Options are every form,
    // all time, like the map.
    const [view, setView] = useState<MapView>({ mode: 'donors' })
    const [selectedForms, setSelectedForms] = useState<string[]>([])
    const formOptions = useChartFormOptions(null, null, selectedForms)
    const donorCountsQuery = useDonorCounts(selectedForms)
    const memberCountsQuery = useMemberRefcodeCounts(
        view.mode === 'members' ? view.status : 'active',
        view.mode === 'members'
    )
    const countsQuery =
        view.mode === 'donors' ? donorCountsQuery : memberCountsQuery
    const refcodeColor = useMemo(
        () => refcodeColorFor(memberCountsQuery.data),
        [memberCountsQuery.data]
    )
    const [readout, setReadout] = useState<StateMapReadout | null>(null)
    const { title, totalLabel } = describeView(view)
    // In the State Refcodes view, the footer also shows unique donors and
    // monthly pledges.
    const readoutState =
        readout && readout.label !== totalLabel ? readout.label : undefined
    const refcodeData =
        view.mode === 'members' ? memberCountsQuery.data : undefined
    const monthlyPledged = stateTotalFor(
        refcodeData?.monthlyPledged,
        readoutState
    )
    const uniqueDonors = stateTotalFor(refcodeData?.donors, readoutState)
    // Shades fitted to the actual numbers (by state code only: the counts are
    // also keyed by state name).
    const colorBuckets = useMemo(() => {
        const states = countsQuery.data?.states ?? {}
        return buildCountBuckets(US_STATES.map(({ code }) => states[code] ?? 0))
    }, [countsQuery.data])
    const map = useMemo(
        () =>
            usMapQuery.data &&
            withScaledMainland(usMapQuery.data, MAINLAND_LAYOUT),
        [usMapQuery.data]
    )

    return (
        <ActivityCard
            title={title}
            icon={FaMapLocationDot}
            headerRight={
                <>
                    {view.mode === 'donors' && (
                        <MultiSelectFilter
                            title="Contribution Forms"
                            options={formOptions}
                            selected={selectedForms}
                            onChange={setSelectedForms}
                        />
                    )}
                    <MapModeMenu view={view} onChange={setView} />
                </>
            }
            footer={{
                variant: 'custom',
                children: (
                    <p className={styles.activityMapFooter} aria-live="polite">
                        <span
                            className={cn(
                                styles.mapReadoutLabel,
                                readout?.selected && styles.mapReadoutSelected
                            )}
                        >
                            {readout?.label ?? totalLabel}
                        </span>
                        <span className={styles.mapReadoutValue}>
                            {readout
                                ? readout.memberCount.toLocaleString()
                                : '\u2014'}
                        </span>
                        {uniqueDonors != null && (
                            <>
                                <span
                                    className={styles.mapReadoutSeparator}
                                    aria-hidden="true"
                                >
                                    ·
                                </span>
                                <span className={styles.mapReadoutLabel}>
                                    Donors
                                </span>
                                <span className={styles.mapReadoutValue}>
                                    {uniqueDonors.toLocaleString()}
                                </span>
                            </>
                        )}
                        {monthlyPledged != null && (
                            <>
                                <span
                                    className={styles.mapReadoutSeparator}
                                    aria-hidden="true"
                                >
                                    ·
                                </span>
                                <span className={styles.mapReadoutValue}>
                                    {formatMonthly(monthlyPledged)}
                                </span>
                            </>
                        )}
                    </p>
                ),
            }}
        >
            <ActivityCardCustomBody
                rowCount={MAP_CARD_ROWS}
                error={
                    loadErrorDetail(usMapQuery) ?? loadErrorDetail(countsQuery)
                }
                errorTitle="Could not load map"
                onRetry={() => {
                    if (usMapQuery.isError) void usMapQuery.refetch()
                    if (countsQuery.isError) void countsQuery.refetch()
                }}
                className={styles.activityMapGridBody}
            >
                {map ? (
                    <StateGridMap
                        shapes={map.shapes}
                        canvas={map.canvas}
                        className={styles.activityMap}
                        showGrid={false}
                        callouts={SMALL_STATE_CALLOUTS}
                        counts={countsQuery}
                        totalLabel={totalLabel}
                        colorBuckets={colorBuckets}
                        colorFor={
                            view.mode === 'members' ? refcodeColor : undefined
                        }
                        onReadoutChange={setReadout}
                        fit
                        pinLeft={PINNED_LEFT}
                    />
                ) : (
                    <div
                        className={cn(
                            styles.activityMapPlaceholder,
                            skeleton.bar
                        )}
                        aria-busy
                    />
                )}
            </ActivityCardCustomBody>
        </ActivityCard>
    )
}
