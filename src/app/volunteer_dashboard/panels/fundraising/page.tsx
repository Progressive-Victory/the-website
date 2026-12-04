'use client'

import { ChartFormFilter } from './ChartFormFilter'
import { DonorMapActivity } from './DonorMapActivity'
import { HoverTooltip } from './HoverTooltip'
import { LoadError } from './LoadError'
import { RecentContributions } from './RecentContributions'
import { TopDonors } from './TopDonors'
import { TopForms } from './TopForms'
import {
    CHART_GRANULARITY_LABELS,
    PRESETS,
    endOfDay,
    formatCount,
    formatCountAxis,
    formatCurrency,
    formatCurrencyAxis,
    formatDonationCountLabel,
    getPickerRange,
    getPresetRange,
    getXToDatePeriodName,
    inferPresetFromRange,
    startOfDay,
    type PeriodComparison,
} from './fundraising.helpers'
import styles from './page.module.css'
import { useFundraisingDashboardController } from './useFundraisingDashboardController'
import {
    DashboardWidget,
    DropdownButton,
    DropdownOverlay,
    DateRangePicker,
    ProgressBar,
    ToggleGroup,
} from '@/components/common'
import { Chart } from '@/components/common/charts/DualAxisBarLineChart'
import { type ChartGranularityMode } from '@/components/common/charts/timeBuckets'
import { NavigationButton } from '@/components/common/navigation_stack/navigation_button/NavigationButton'
import Panel from '@/components/common/panel/Panel'
import { ProtectedPanel } from '@/components/common/panel/ProtectedPanel'
import { PermissionIds } from '@/models'
import { cn, toBrowserWallClock } from '@/util'
import { useEffect, useRef, useState } from 'react'
import { FaMinus, FaPlus } from 'react-icons/fa'
import { FaDollarSign, FaMoneyCheckDollar, FaMoneyBills } from 'react-icons/fa6'
import { FiCheck } from 'react-icons/fi'

function ComparisonTooltipContent({
    comparison,
}: {
    comparison: PeriodComparison | null
}) {
    if (!comparison) return null

    const rows = [
        { ...comparison.current, dotClass: styles.tooltipDotCurrent },
        { ...comparison.previous, dotClass: styles.tooltipDotPrevious },
    ]
    const change = comparison.current.amount - comparison.previous.amount
    const changeTone =
        change > 0
            ? { Icon: FaPlus, className: styles.tooltipChangePositive }
            : change < 0
              ? { Icon: FaMinus, className: styles.tooltipChangeNegative }
              : { Icon: null, className: undefined }

    return (
        <>
            <span className={styles.tooltipLabel}>Period Comparison</span>
            <span className={styles.tooltipTable}>
                {rows.map(({ label, amount, dotClass }) => (
                    <span key={label} className={styles.tooltipTableRow}>
                        <span className={cn(styles.tooltipDot, dotClass)} />
                        <span>{label}</span>
                        <span className={styles.tooltipAmount}>
                            {formatCurrency(amount)}
                        </span>
                    </span>
                ))}
                <span className={styles.tooltipDivider} />
                <span
                    className={cn(styles.tooltipTableRow, changeTone.className)}
                >
                    <span />
                    <span className={styles.tooltipChangeSign}>
                        {changeTone.Icon && (
                            <changeTone.Icon aria-hidden="true" />
                        )}
                    </span>
                    <span className={styles.tooltipAmount}>
                        {formatCurrency(Math.abs(change))}
                    </span>
                </span>
            </span>
        </>
    )
}

export default function Page() {
    const [dateRangeOverlayMaxHeight, setDateRangeOverlayMaxHeight] =
        useState<number>()
    const [dateRangeOverlayOffset, setDateRangeOverlayOffset] = useState(0)
    const [isNarrowDateRangeLayout, setIsNarrowDateRangeLayout] =
        useState(false)
    const dateRangeTriggerRef = useRef<HTMLButtonElement | null>(null)
    const dateRangeOverlayRef = useRef<HTMLDivElement | null>(null)

    // #TODO figure out a better way to handle the large number of returned values from the controller.
    const {
        startDate,
        endDate,
        committedPreset,
        draftPreset,
        draftStartDate,
        draftEndDate,
        smoothLine,
        showAreaFill,
        showDonationsLine,
        chartBarDisplayMode,
        zoomEnabled,
        showFullXToDateSpan,
        granularityMode,
        selectedRangeLabel,
        raisedKickerLabel,
        recurringPct,
        oneTimePct,
        recurringDollarsChange,
        recurringComparison,
        comparisonLabel,
        validGranularityModes,
        chartPoints,
        chartLoadError,
        chartLoading,
        totalsLoading,
        retryChart,
        statsLoadError,
        retryStats,
        chartViewOverrideActive,
        allTimeFirst,
        isXToDateSpanOptionRelevant,
        canApplyCustomRange,
        isAwaitingDraftEndDate,
        statsQuery,
        allTimeStatsQuery,
        membershipCountQuery,
        contributionCountQuery,
        setStartDate,
        setEndDate,
        setCommittedPreset,
        setDraftPreset,
        setDraftStartDate,
        setDraftEndDate,
        setSmoothLine,
        setShowAreaFill,
        setShowDonationsLine,
        setChartBarDisplayMode,
        setZoomEnabled,
        setShowFullXToDateSpan,
        setGranularityMode,
        selectedForms,
        setSelectedForms,
        formOptions,
        applyChartViewOverrideRange,
        resetChartViewToSelectedRange,
    } = useFundraisingDashboardController()

    const stats: Partial<typeof statsQuery.data> = statsQuery.data ?? {}

    const recurringChangeAmount =
        typeof recurringDollarsChange === 'number' &&
        Number.isFinite(recurringDollarsChange)
            ? recurringDollarsChange
            : null

    const recurringChangeLabel =
        recurringChangeAmount == null
            ? null
            : `${recurringChangeAmount > 0 ? '+' : recurringChangeAmount < 0 ? '-' : ''}${formatCurrency(
                  Math.abs(recurringChangeAmount)
              )}`

    useEffect(() => {
        const viewportPadding = 12
        const constrainedBottomMargin = 16
        const triggerGap = 6
        const narrowOverlayQuery = '(max-width: 53rem)'

        const updateDateRangeOverlayPosition = () => {
            const trigger = dateRangeTriggerRef.current
            const overlay = dateRangeOverlayRef.current
            if (!trigger || !overlay) return

            const isNarrowLayout = window.matchMedia(narrowOverlayQuery).matches
            setIsNarrowDateRangeLayout(isNarrowLayout)
            if (isNarrowLayout) {
                setDateRangeOverlayOffset(0)
                setDateRangeOverlayMaxHeight(undefined)
                return
            }

            const triggerRect = trigger.getBoundingClientRect()
            const viewportHeight = window.innerHeight
            const naturalOverlayHeight = overlay.scrollHeight
            const naturalTop = triggerRect.bottom + triggerGap
            const naturalViewportBottom = viewportHeight - viewportPadding

            const naturalBottom = naturalTop + naturalOverlayHeight
            const shouldUseConstrainedBottomMargin =
                naturalBottom > naturalViewportBottom
            const viewportBottom =
                viewportHeight -
                viewportPadding -
                (shouldUseConstrainedBottomMargin ? constrainedBottomMargin : 0)

            const overflowBelow = Math.max(0, naturalBottom - viewportBottom)
            const maxUpwardShift = Math.max(0, naturalTop - viewportPadding)
            const upwardShift = isNarrowLayout
                ? 0
                : Math.min(overflowBelow, maxUpwardShift)

            const shiftedTop = naturalTop - upwardShift
            const availableHeight = viewportBottom - shiftedTop

            setDateRangeOverlayOffset(Math.floor(upwardShift))

            if (availableHeight >= naturalOverlayHeight) {
                setDateRangeOverlayMaxHeight(undefined)
                return
            }

            setDateRangeOverlayMaxHeight(
                Math.max(0, Math.floor(availableHeight))
            )
        }

        updateDateRangeOverlayPosition()
        window.addEventListener('resize', updateDateRangeOverlayPosition)
        window.addEventListener('scroll', updateDateRangeOverlayPosition, true)

        return () => {
            window.removeEventListener('resize', updateDateRangeOverlayPosition)
            window.removeEventListener(
                'scroll',
                updateDateRangeOverlayPosition,
                true
            )
        }
    }, [draftStartDate, draftEndDate, committedPreset])
    const [pickerStartDate, pickerEndDate] = getPickerRange(
        draftPreset,
        draftStartDate,
        draftEndDate,
        allTimeFirst
    )

    const renderDropdownMenu = (closeDropdown: () => void) => (
        <DropdownOverlay
            ref={dateRangeOverlayRef}
            className={styles.customDateRangeBox}
            narrowLayoutMode="flow"
            style={{
                maxHeight:
                    dateRangeOverlayMaxHeight != null
                        ? `${dateRangeOverlayMaxHeight}px`
                        : undefined,
                transform: `translateY(-${dateRangeOverlayOffset}px)`,
                marginTop: isNarrowDateRangeLayout ? '0.35rem' : undefined,
            }}
            label="Select date range"
            onClose={() => {
                closeDropdown()
            }}
            body={
                <>
                    <div className={styles.dateRangePresetCol}>
                        {PRESETS.map((preset) => {
                            const isCommitted = committedPreset === preset
                            const isDraft = draftPreset === preset
                            const classes = [styles.dateRangePresetButton]
                            if (isCommitted)
                                classes.push(
                                    styles.dateRangePresetButtonCommitted
                                )
                            if (isDraft)
                                classes.push(styles.dateRangePresetButtonDraft)
                            return (
                                <button
                                    key={preset}
                                    type="button"
                                    className={classes.join(' ')}
                                    onClick={() => {
                                        // All Time has no date limits, so it never
                                        // waits on the first-donation date to load.
                                        const [s, e] = getPresetRange(preset)
                                        setDraftStartDate(s)
                                        setDraftEndDate(e)
                                        setDraftPreset(preset)
                                    }}
                                    aria-pressed={isDraft}
                                    aria-current={
                                        isCommitted ? 'true' : undefined
                                    }
                                >
                                    <span>{preset}</span>
                                    <span
                                        className={styles.dateRangePresetCheck}
                                        aria-hidden="true"
                                    >
                                        {isCommitted && <FiCheck size={14} />}
                                    </span>
                                </button>
                            )
                        })}
                    </div>

                    <DateRangePicker
                        startDate={
                            pickerStartDate &&
                            toBrowserWallClock(pickerStartDate)
                        }
                        endDate={
                            pickerEndDate && toBrowserWallClock(pickerEndDate)
                        }
                        onRangeChange={(
                            pickedStart: Date | null,
                            pickedEnd: Date | null
                        ) => {
                            // The picker works in the browser's zone; keep the
                            // picked calendar days, in the reporting zone.
                            const nextStartDate =
                                pickedStart && startOfDay(pickedStart)
                            const nextEndDate = pickedEnd && endOfDay(pickedEnd)
                            setDraftStartDate(nextStartDate)
                            setDraftEndDate(nextEndDate)
                            setDraftPreset(
                                inferPresetFromRange(
                                    nextStartDate,
                                    nextEndDate,
                                    allTimeFirst
                                )
                            )
                        }}
                    />
                </>
            }
            bodyClassName={styles.dateRangePopBody}
            footerButtonLabel={
                isAwaitingDraftEndDate ? 'Select End Date' : 'Select'
            }
            footerButtonDisabled={!canApplyCustomRange}
            footerButtonOnClick={() => {
                if (!canApplyCustomRange) return
                setStartDate(draftStartDate)
                setEndDate(draftEndDate)
                setCommittedPreset(draftPreset)
                closeDropdown()
            }}
        />
    )

    const renderChart = () => {
        const handleRangeSelect = ({
            start,
            end,
        }: {
            start: Date
            end: Date
        }) => {
            const oneDayMs = 24 * 60 * 60 * 1000
            const inclusiveRangeMs = end.getTime() - start.getTime() + 1000

            if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
                return

            if (inclusiveRangeMs < oneDayMs) return

            applyChartViewOverrideRange({
                start,
                end,
            })
        }

        const renderChartOptions = (closeDropdown: () => void) => (
            <DropdownOverlay
                className={styles.chartOptionsBox}
                label="Chart Options"
                onClose={() => {
                    closeDropdown()
                }}
                bodyClassName={styles.chartOptionsBody}
                body={
                    <>
                        <div className={styles.chartOptionRow}>
                            <span className={styles.chartOptionLabel}>
                                Time scale
                            </span>
                            <ToggleGroup<ChartGranularityMode>
                                ariaLabel="Time scale"
                                orientation="horizontal"
                                value={granularityMode}
                                options={(
                                    [
                                        'auto',
                                        'year',
                                        'quarter',
                                        'month',
                                        'week',
                                        'day',
                                        'hour',
                                    ] as ChartGranularityMode[]
                                )
                                    .filter((mode) =>
                                        validGranularityModes.includes(mode)
                                    )
                                    .map((mode) => ({
                                        value: mode,
                                        label: CHART_GRANULARITY_LABELS[mode],
                                    }))}
                                onChange={setGranularityMode}
                            />
                        </div>

                        {isXToDateSpanOptionRelevant && (
                            <div className={styles.chartOptionRow}>
                                <span className={styles.chartOptionLabel}>
                                    Show{' '}
                                    {getXToDatePeriodName(
                                        committedPreset,
                                        granularityMode
                                    )}{' '}
                                    To Date
                                </span>
                                <ToggleGroup<boolean>
                                    ariaLabel="X-to-date span"
                                    orientation="horizontal"
                                    value={showFullXToDateSpan}
                                    options={[
                                        {
                                            value: true,
                                            label: 'Hide',
                                        },
                                        {
                                            value: false,
                                            label: 'Show',
                                        },
                                    ]}
                                    onChange={setShowFullXToDateSpan}
                                />
                            </div>
                        )}

                        <div className={styles.chartOptionRow}>
                            <span className={styles.chartOptionLabel}>
                                Contributions line
                            </span>
                            <ToggleGroup<boolean>
                                ariaLabel="Contributions line"
                                orientation="horizontal"
                                value={showDonationsLine}
                                options={[
                                    {
                                        value: true,
                                        label: 'Show',
                                    },
                                    {
                                        value: false,
                                        label: 'Hide',
                                    },
                                ]}
                                onChange={setShowDonationsLine}
                            />
                        </div>

                        {showDonationsLine && (
                            <>
                                <div className={styles.chartOptionRow}>
                                    <span className={styles.chartOptionLabel}>
                                        Line style
                                    </span>
                                    <ToggleGroup<boolean>
                                        ariaLabel="Line style"
                                        orientation="horizontal"
                                        value={smoothLine}
                                        options={[
                                            {
                                                value: true,
                                                label: 'Curved',
                                            },
                                            {
                                                value: false,
                                                label: 'Straight',
                                            },
                                        ]}
                                        onChange={setSmoothLine}
                                    />
                                </div>

                                <div className={styles.chartOptionRow}>
                                    <span className={styles.chartOptionLabel}>
                                        Area fill
                                    </span>
                                    <ToggleGroup<boolean>
                                        ariaLabel="Area fill"
                                        orientation="horizontal"
                                        value={showAreaFill}
                                        options={[
                                            {
                                                value: true,
                                                label: 'Show',
                                            },
                                            {
                                                value: false,
                                                label: 'Hide',
                                            },
                                        ]}
                                        onChange={setShowAreaFill}
                                    />
                                </div>
                            </>
                        )}

                        <div className={styles.chartOptionRow}>
                            <span className={styles.chartOptionLabel}>
                                Drag To Zoom
                            </span>
                            <ToggleGroup<boolean>
                                ariaLabel="Chart zoom"
                                orientation="horizontal"
                                value={zoomEnabled}
                                options={[
                                    {
                                        value: true,
                                        label: 'Enabled',
                                    },
                                    {
                                        value: false,
                                        label: 'Disabled',
                                    },
                                ]}
                                onChange={setZoomEnabled}
                            />
                        </div>

                        <div className={styles.chartOptionRow}>
                            <span className={styles.chartOptionLabel}>
                                Bar layout
                            </span>
                            <ToggleGroup<'grouped' | 'stacked'>
                                ariaLabel="Bar layout"
                                orientation="horizontal"
                                value={chartBarDisplayMode}
                                options={[
                                    {
                                        value: 'stacked',
                                        label: 'Stacked',
                                    },
                                    {
                                        value: 'grouped',
                                        label: 'Seperate',
                                    },
                                ]}
                                onChange={setChartBarDisplayMode}
                            />
                        </div>
                    </>
                }
            />
        )

        return (
            <Chart
                title="Fundraising Volume"
                hint="Date Range"
                points={chartPoints}
                loading={chartLoading}
                smoothLine={smoothLine}
                showAreaFill={showAreaFill}
                showLine={showDonationsLine}
                barDisplayMode={chartBarDisplayMode}
                seriesLabels={{
                    primaryBar: 'One-Time Amount',
                    secondaryBar: 'Recurring Amount',
                    line: 'Total Donations',
                }}
                valueFormatters={{
                    primaryBar: (value) => formatCurrency(value),
                    secondaryBar: (value) => formatCurrency(value),
                    line: (value) => formatCount(value),
                }}
                axisFormatters={{
                    left: formatCurrencyAxis,
                    right: formatCountAxis,
                }}
                ariaLabel="Fundraising volume by period: one-time and recurring dollars with total donations"
                chartAriaLabel={`Fundraising volume across ${chartPoints.length} periods`}
                tableConfig={{
                    caption: 'Fundraising volume per period',
                    periodHeader: 'Period',
                    primaryBarHeader: 'One-Time',
                    secondaryBarHeader: 'Recurring',
                    lineHeader: 'Donations',
                }}
                onRangeSelect={zoomEnabled ? handleRangeSelect : undefined}
                cornerTopRight={
                    chartViewOverrideActive && (
                        <button
                            type="button"
                            className={styles.resetViewButton}
                            onClick={resetChartViewToSelectedRange}
                        >
                            Reset
                        </button>
                    )
                }
                headerRight={
                    <div className={styles.chartOptionsControl}>
                        <ChartFormFilter
                            options={formOptions}
                            selected={selectedForms}
                            onChange={setSelectedForms}
                        />
                        <DropdownButton
                            type="button"
                            label="Chart Options"
                            buttonVariant="minimal"
                            menu={({ closeDropdown }) =>
                                renderChartOptions(closeDropdown)
                            }
                        />
                    </div>
                }
            />
        )
    }

    return (
        <ProtectedPanel
            label="Fundraising"
            requiredPermissions={[PermissionIds.VIEW_FUNDRAISING_PANEL]}
        >
            <Panel includeHeader label="Fundraising">
                <div className={styles.panelContents}>
                    <div className={styles.scrollView}>
                        <div className={styles.galleryHeader}>
                            <h1 className={styles.galleryTitle}>Fundraising</h1>
                            <p className={styles.gallerySubTitle}>
                                Manage ActBlue donors and contribution records.
                            </p>
                        </div>

                        <div className={styles.dashboard}>
                            <div className={styles.dashboardTopRow}>
                                <div className={styles.dashboardSummaryGroup}>
                                    <div className={styles.dashboardKicker}>
                                        {raisedKickerLabel}
                                    </div>
                                    <div className={styles.heroValue}>
                                        {formatCurrency(
                                            stats.totalDollarsRaised
                                        )}
                                    </div>
                                </div>

                                <div className={styles.dashboardDateGroup}>
                                    <div className={styles.dateContainer}>
                                        <div
                                            className={
                                                styles.dateFilterControls
                                            }
                                        >
                                            <label
                                                htmlFor="fundraising-date-range-trigger"
                                                className={
                                                    styles.dateFilterLabel
                                                }
                                            >
                                                <span
                                                    className={
                                                        styles.timeZoneNote
                                                    }
                                                >
                                                    Eastern Time ·{' '}
                                                </span>
                                                Date Range
                                            </label>

                                            <DropdownButton
                                                id="fundraising-date-range-trigger"
                                                type="button"
                                                ref={dateRangeTriggerRef}
                                                className={
                                                    styles.dateRangeTriggerButton
                                                }
                                                buttonVariant="long"
                                                label={selectedRangeLabel}
                                                onClick={() => {
                                                    setDraftStartDate(startDate)
                                                    setDraftEndDate(endDate)
                                                    setDraftPreset(
                                                        committedPreset
                                                    )
                                                }}
                                                menu={({ closeDropdown }) =>
                                                    renderDropdownMenu(
                                                        closeDropdown
                                                    )
                                                }
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={styles.metricGrid}>
                                <LoadError
                                    message={statsLoadError}
                                    onRetry={retryStats}
                                />
                                <DashboardWidget
                                    title="Recurring"
                                    value={formatCurrency(
                                        stats.recurringDollarsRaised
                                    )}
                                    valueChange={
                                        recurringChangeLabel != null && (
                                            <HoverTooltip
                                                content={
                                                    <ComparisonTooltipContent
                                                        comparison={
                                                            recurringComparison
                                                        }
                                                    />
                                                }
                                                className={
                                                    recurringChangeAmount !=
                                                        null &&
                                                    recurringChangeAmount < 0
                                                        ? styles.metricChangeNegative
                                                        : styles.metricChangePositive
                                                }
                                            >
                                                {recurringChangeLabel}
                                                <span className={styles.srOnly}>
                                                    {` ${comparisonLabel}`}
                                                </span>
                                            </HoverTooltip>
                                        )
                                    }
                                    stat1={
                                        recurringPct != null &&
                                        stats.recurringContributionCount != null
                                            ? `${recurringPct}% of total`
                                            : '—'
                                    }
                                    stat2={
                                        stats.recurringContributionCount != null
                                            ? formatDonationCountLabel(
                                                  stats.recurringContributionCount
                                              )
                                            : '—'
                                    }
                                />

                                <DashboardWidget
                                    title="One-Time"
                                    value={formatCurrency(
                                        stats.oneTimeDollarsRaised
                                    )}
                                    stat1={
                                        oneTimePct != null &&
                                        stats.oneTimeContributionCount != null
                                            ? `${oneTimePct}% of total`
                                            : '—'
                                    }
                                    stat2={
                                        stats.oneTimeContributionCount != null
                                            ? formatDonationCountLabel(
                                                  stats.oneTimeContributionCount
                                              )
                                            : '—'
                                    }
                                />

                                <DashboardWidget
                                    title="Donors"
                                    value={formatCount(stats.totalDonorCount)}
                                    stat1={`Recurring ${formatCount(
                                        stats.recurringDonorCount
                                    )}`}
                                    stat2={`One-Time ${formatCount(
                                        stats.oneTimeDonorCount
                                    )}`}
                                />

                                <DashboardWidget
                                    title="Contributions"
                                    value={formatCount(
                                        stats.totalContributionCount
                                    )}
                                    stat1={`Recurring ${formatCount(
                                        stats.recurringContributionCount
                                    )}`}
                                    stat2={`One-Time ${formatCount(
                                        stats.oneTimeContributionCount
                                    )}`}
                                />
                            </div>

                            <LoadError
                                message={chartLoadError}
                                onRetry={retryChart}
                            />
                            {renderChart()}

                            <ProgressBar
                                label="One-Time Share"
                                loading={totalsLoading}
                                value={oneTimePct}
                                fill="linear-gradient(90deg, #9fb9e1 0%, #7f9fd4 52%, #6d95d1 100%)"
                            />
                            <ProgressBar
                                label="Recurring Share"
                                loading={totalsLoading}
                                value={recurringPct}
                                fill="linear-gradient(90deg, #b8da72 0%, #94c92d 48%, #7fb800 100%)"
                            />
                        </div>

                        <div className={styles.activityGrid}>
                            <RecentContributions />
                            <TopForms startDate={startDate} endDate={endDate} />
                            <DonorMapActivity />
                            <TopDonors />
                        </div>

                        <div className={styles.grid}>
                            <NavigationButton
                                label="Donors"
                                description="ActBlue donors, totals, and donor records."
                                href="/volunteer_dashboard/panels/donors"
                                icon={FaDollarSign}
                                tag={{
                                    count: allTimeStatsQuery.data
                                        ?.totalDonorCount,
                                }}
                                buttonType="card"
                                trackPanelHistory
                            />

                            <NavigationButton
                                label="Contributions"
                                description="Contribution lineitems, payment info, and details."
                                href="/volunteer_dashboard/panels/contributions"
                                icon={FaMoneyBills}
                                tag={{
                                    count: contributionCountQuery.data?.count,
                                }}
                                buttonType="card"
                                trackPanelHistory
                            />

                            <NavigationButton
                                label="Membership"
                                description="Dues Paying Membership switchboard."
                                href="/volunteer_dashboard/panels/membership"
                                icon={FaMoneyCheckDollar}
                                tag={{
                                    count: membershipCountQuery.data?.count,
                                }}
                                buttonType="card"
                                trackPanelHistory
                            />
                        </div>
                    </div>
                </div>
            </Panel>
        </ProtectedPanel>
    )
}
