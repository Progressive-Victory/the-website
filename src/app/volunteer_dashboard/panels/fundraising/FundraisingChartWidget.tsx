import { ChartFormFilter } from './ChartFormFilter'
import {
    CHART_GRANULARITY_LABELS,
    formatCount,
    formatCountAxis,
    formatCurrency,
    formatCurrencyAxis,
    getXToDatePeriodName,
} from './fundraising.helpers'
import styles from './page.module.css'
import type { useFundraisingDashboardController } from './useFundraisingDashboardController'
import {
    DASHBOARD_TILE_SIZES,
    DashboardTile,
    DropdownButton,
    DropdownOverlay,
    ToggleGroup,
    type DashboardTileSize,
} from '@/components/common'
import { Chart } from '@/components/common/charts/DualAxisBarLineChart'
import { type ChartGranularityMode } from '@/components/common/charts/timeBuckets'

/** What the chart needs from a fundraising dashboard controller. */
type FundraisingController = Pick<
    ReturnType<typeof useFundraisingDashboardController>,
    | 'committedPreset'
    | 'smoothLine'
    | 'showAreaFill'
    | 'showDonationsLine'
    | 'chartBarDisplayMode'
    | 'zoomEnabled'
    | 'showFullXToDateSpan'
    | 'granularityMode'
    | 'validGranularityModes'
    | 'chartPoints'
    | 'chartLoading'
    | 'chartViewOverrideActive'
    | 'isXToDateSpanOptionRelevant'
    | 'setSmoothLine'
    | 'setShowAreaFill'
    | 'setShowDonationsLine'
    | 'setChartBarDisplayMode'
    | 'setZoomEnabled'
    | 'setShowFullXToDateSpan'
    | 'setGranularityMode'
    | 'selectedForms'
    | 'setSelectedForms'
    | 'formOptions'
    | 'applyChartViewOverrideRange'
    | 'resetChartViewToSelectedRange'
>

interface FundraisingChartProps {
    /** The panel's controller, so the chart shares its date range and forms. */
    controller: FundraisingController
    /** Fill the parent's height (e.g. in a dashboard tile). */
    fill?: boolean
}

/** The Fundraising Volume chart with its form filter and Chart Options. */
export function FundraisingChart({
    controller,
    fill = false,
}: FundraisingChartProps) {
    const {
        committedPreset,
        smoothLine,
        showAreaFill,
        showDonationsLine,
        chartBarDisplayMode,
        zoomEnabled,
        showFullXToDateSpan,
        granularityMode,
        validGranularityModes,
        chartPoints,
        chartLoading,
        chartViewOverrideActive,
        isXToDateSpanOptionRelevant,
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
    } = controller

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

/** Preset dashboard widget: the fundraising chart in a `medium` (2×2) tile. */
export function FundraisingChartWidget({
    size = 'medium',
    ...props
}: Omit<FundraisingChartProps, 'fill'> & { size?: DashboardTileSize }) {
    return (
        <DashboardTile size={size}>
            {/* Fixed-height tiles stretch the plot to fit; content-height tiles
                (e.g. fullAuto) keep the chart's natural height. */}
            <FundraisingChart
                {...props}
                fill={DASHBOARD_TILE_SIZES[size].rows !== 'auto'}
            />
        </DashboardTile>
    )
}
