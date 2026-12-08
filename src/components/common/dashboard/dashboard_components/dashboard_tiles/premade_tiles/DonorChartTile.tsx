import { ChartFormFilter } from '../../premade_controls/ChartFormFilter'
import optionStyles from '../TileOptionsMenu.module.css'
import {
    getXToDatePeriodName,
    useChartData,
    useChartDisplayOptions,
    useChartView,
} from './DonorChartTile.helpers'
import styles from './DonorChartTile.module.css'
import {
    useChartFormOptions,
    useFundraisingFilters,
} from '@/app/volunteer_dashboard/panels/fundraising/fundraising.helpers'
import { Chart } from '@/components/common/charts/DualAxisBarLineChart'
import {
    CHART_GRANULARITY_LABELS,
    type ChartGranularityMode,
} from '@/components/common/charts/timeBuckets'
import { DashboardTile } from '@/components/common/dashboard/Dashboard'
import {
    DASHBOARD_TILE_SIZES,
    type DashboardTileSize,
} from '@/components/common/dashboard/dashboard.helpers'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuCustom,
} from '@/components/common/dropdown'
import { LoadError } from '@/components/common/load_error/LoadError'
import { ToggleGroup } from '@/components/common/toggle/Toggle'
import {
    formatCount,
    formatCountAxis,
    formatCurrency,
    formatCurrencyAxis,
} from '@/util'

interface FundraisingChartProps {
    /** Fill the parent's height (e.g. in a dashboard tile). */
    fill?: boolean
}

/**
 * The Fundraising Volume chart with its form filter and Chart Options. Follows
 * the surrounding dashboard's date range and forms, or its own outside one.
 */
export function FundraisingChart({ fill = false }: FundraisingChartProps) {
    const {
        startDate,
        endDate,
        committedPreset,
        isXToDateSpanOptionRelevant,
        selectedForms,
        setSelectedForms,
        allTimeFirst,
    } = useFundraisingFilters()
    const {
        smoothLine,
        showAreaFill,
        showDonationsLine,
        chartBarDisplayMode,
        zoomEnabled,
        showFullXToDateSpan,
        setSmoothLine,
        setShowAreaFill,
        setShowDonationsLine,
        setChartBarDisplayMode,
        setZoomEnabled,
        setShowFullXToDateSpan,
    } = useChartDisplayOptions()
    const {
        granularityMode,
        validGranularityModes,
        chartBuckets,
        chartViewOverrideActive,
        setGranularityMode,
        applyChartViewOverrideRange,
        resetChartViewToSelectedRange,
    } = useChartView({
        startDate,
        endDate,
        committedPreset,
        showFullXToDateSpan,
        zoomEnabled,
        allTimeFirst,
    })
    const { chartPoints, chartLoading, chartLoadError, retryChart } =
        useChartData(chartBuckets, selectedForms)
    const formOptions = useChartFormOptions(startDate, endDate, selectedForms)

    const handleRangeSelect = ({ start, end }: { start: Date; end: Date }) => {
        const oneDayMs = 24 * 60 * 60 * 1000
        const inclusiveRangeMs = end.getTime() - start.getTime() + 1000

        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return

        if (inclusiveRangeMs < oneDayMs) return

        applyChartViewOverrideRange({
            start,
            end,
        })
    }

    const renderChartOptions = (closeDropdown: () => void) => (
        <DropdownMenu
            className={optionStyles.menu}
            label="Chart Options"
            onClose={() => {
                closeDropdown()
            }}
        >
            <DropdownMenuCustom className={optionStyles.body}>
                <div className={optionStyles.row}>
                    <span className={optionStyles.label}>Time scale</span>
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
                    <div className={optionStyles.row}>
                        <span className={optionStyles.label}>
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

                <div className={optionStyles.row}>
                    <span className={optionStyles.label}>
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
                        <div className={optionStyles.row}>
                            <span className={optionStyles.label}>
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

                        <div className={optionStyles.row}>
                            <span className={optionStyles.label}>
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

                <div className={optionStyles.row}>
                    <span className={optionStyles.label}>Drag To Zoom</span>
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

                <div className={optionStyles.row}>
                    <span className={optionStyles.label}>Bar layout</span>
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
            </DropdownMenuCustom>
        </DropdownMenu>
    )

    return (
        <div className={styles.chartWidget}>
            <LoadError message={chartLoadError} onRetry={retryChart} />
            <Chart
                fill={fill}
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
                    <div className={optionStyles.control}>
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
        </div>
    )
}

/** Preset dashboard widget: the fundraising chart in a `medium` (2×2) tile. */
export function DonorChartTile({
    size = 'medium',
}: {
    size?: DashboardTileSize
}) {
    return (
        <DashboardTile size={size}>
            {/* Fixed-height tiles stretch the plot to fit; content-height tiles
                (e.g. fullAuto) keep the chart's natural height. */}
            <FundraisingChart
                fill={DASHBOARD_TILE_SIZES[size].rows !== 'auto'}
            />
        </DashboardTile>
    )
}
