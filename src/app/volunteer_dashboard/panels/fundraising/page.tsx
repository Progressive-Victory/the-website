'use client'

import { DonorMapActivity } from './DonorMapActivity'
import { FundraisingChartWidget } from './FundraisingChartWidget'
import { HoverTooltip } from './HoverTooltip'
import { LoadError } from './LoadError'
import { RecentContributions } from './RecentContributions'
import { TopDonors } from './TopDonors'
import { TopForms } from './TopForms'
import {
    formatCount,
    formatCurrency,
    formatDonationCountLabel,
    type PeriodComparison,
} from './fundraising.helpers'
import styles from './page.module.css'
import { useFundraisingDashboardController } from './useFundraisingDashboardController'
import { getDateRangeMenuProps } from './useFundraisingDateRange'
import {
    Dashboard,
    DashboardGrid,
    DashboardTile,
    DashboardWidget,
    DropdownButton,
    DropdownMenuDateRange,
    ProgressBar,
} from '@/components/common'
import { NavigationButton } from '@/components/common/navigation_stack/navigation_button/NavigationButton'
import Panel from '@/components/common/panel/Panel'
import { ProtectedPanel } from '@/components/common/panel/ProtectedPanel'
import { PermissionIds } from '@/models'
import { cn } from '@/util'
import { FaMinus, FaPlus } from 'react-icons/fa'
import { FaDollarSign, FaMoneyCheckDollar, FaMoneyBills } from 'react-icons/fa6'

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
    // #TODO figure out a better way to handle the large number of returned values from the controller.
    const controller = useFundraisingDashboardController()
    const {
        raisedKickerLabel,
        recurringPct,
        oneTimePct,
        recurringDollarsChange,
        recurringComparison,
        comparisonLabel,
        chartLoadError,
        totalsLoading,
        retryChart,
        statsLoadError,
        retryStats,
        allTimeFirst,
        statsQuery,
        allTimeStatsQuery,
        membershipCountQuery,
        contributionCountQuery,
    } = controller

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

                        <Dashboard
                            kicker={raisedKickerLabel}
                            value={formatCurrency(stats.totalDollarsRaised)}
                            controls={
                                <div className={styles.dateContainer}>
                                    <div className={styles.dateFilterControls}>
                                        <label
                                            htmlFor="fundraising-date-range-trigger"
                                            className={styles.dateFilterLabel}
                                        >
                                            <span
                                                className={styles.timeZoneNote}
                                            >
                                                Eastern Time ·{' '}
                                            </span>
                                            Date Range
                                        </label>

                                        <DropdownButton
                                            id="fundraising-date-range-trigger"
                                            type="button"
                                            className={
                                                styles.dateRangeTriggerButton
                                            }
                                            label={
                                                controller.selectedRangeLabel
                                            }
                                            menu={
                                                <DropdownMenuDateRange
                                                    {...getDateRangeMenuProps(
                                                        controller,
                                                        allTimeFirst
                                                    )}
                                                    narrowLayoutMode="flow"
                                                    fitToViewport
                                                />
                                            }
                                        />
                                    </div>
                                </div>
                            }
                        >
                            <LoadError
                                message={statsLoadError}
                                onRetry={retryStats}
                            />
                            <LoadError
                                message={chartLoadError}
                                onRetry={retryChart}
                            />
                            <DashboardGrid className={styles.tiles}>
                                <DashboardTile size="widget">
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
                                                        recurringChangeAmount <
                                                            0
                                                            ? styles.metricChangeNegative
                                                            : styles.metricChangePositive
                                                    }
                                                >
                                                    {recurringChangeLabel}
                                                    <span
                                                        className={
                                                            styles.srOnly
                                                        }
                                                    >
                                                        {` ${comparisonLabel}`}
                                                    </span>
                                                </HoverTooltip>
                                            )
                                        }
                                        stat1={
                                            recurringPct != null &&
                                            stats.recurringContributionCount !=
                                                null
                                                ? `${recurringPct}% of total`
                                                : '—'
                                        }
                                        stat2={
                                            stats.recurringContributionCount !=
                                            null
                                                ? formatDonationCountLabel(
                                                      stats.recurringContributionCount
                                                  )
                                                : '—'
                                        }
                                    />
                                </DashboardTile>

                                <DashboardTile size="widget">
                                    <DashboardWidget
                                        title="One-Time"
                                        value={formatCurrency(
                                            stats.oneTimeDollarsRaised
                                        )}
                                        stat1={
                                            oneTimePct != null &&
                                            stats.oneTimeContributionCount !=
                                                null
                                                ? `${oneTimePct}% of total`
                                                : '—'
                                        }
                                        stat2={
                                            stats.oneTimeContributionCount !=
                                            null
                                                ? formatDonationCountLabel(
                                                      stats.oneTimeContributionCount
                                                  )
                                                : '—'
                                        }
                                    />
                                </DashboardTile>

                                <DashboardTile size="widget">
                                    <DashboardWidget
                                        title="Donors"
                                        value={formatCount(
                                            stats.totalDonorCount
                                        )}
                                        stat1={`Recurring ${formatCount(
                                            stats.recurringDonorCount
                                        )}`}
                                        stat2={`One-Time ${formatCount(
                                            stats.oneTimeDonorCount
                                        )}`}
                                    />
                                </DashboardTile>

                                <DashboardTile size="widget">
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
                                </DashboardTile>
                                <FundraisingChartWidget
                                    controller={controller}
                                    size="fullAuto"
                                />
                            </DashboardGrid>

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
                        </Dashboard>

                        <div className={styles.activityGrid}>
                            <RecentContributions />
                            <TopForms
                                panelRange={controller}
                                allTimeFirst={allTimeFirst}
                            />
                            <DonorMapActivity />
                            <TopDonors
                                panelRange={controller}
                                allTimeFirst={allTimeFirst}
                            />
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
