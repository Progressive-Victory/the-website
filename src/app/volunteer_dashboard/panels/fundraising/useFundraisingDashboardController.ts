import { useChartDisplayOptions } from './useChartDisplayOptions'
import { useFundraisingChartData } from './useFundraisingChartData'
import { useFundraisingChartView } from './useFundraisingChartView'
import { useFundraisingDateRange } from './useFundraisingDateRange'
import { useFundraisingStats } from './useFundraisingStats'

/** Everything the fundraising panel needs, combined from the focused hooks. */
export function useFundraisingDashboardController() {
    const dateRange = useFundraisingDateRange()
    const displayOptions = useChartDisplayOptions()
    const stats = useFundraisingStats(dateRange)
    const chartView = useFundraisingChartView({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        committedPreset: dateRange.committedPreset,
        showFullXToDateSpan: displayOptions.showFullXToDateSpan,
        zoomEnabled: displayOptions.zoomEnabled,
        allTimeFirst: stats.allTimeFirst,
    })
    const chartData = useFundraisingChartData(chartView.chartBuckets)

    return {
        ...dateRange,
        ...displayOptions,
        ...stats,
        ...chartView,
        ...chartData,
    }
}
