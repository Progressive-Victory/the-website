import { useChartDisplayOptions } from './useChartDisplayOptions'
import {
    useChartFormOptions,
    useFundraisingChartData,
} from './useFundraisingChartData'
import { useFundraisingChartView } from './useFundraisingChartView'
import { useFundraisingDateRange } from './useFundraisingDateRange'
import { useFundraisingStats } from './useFundraisingStats'
import { useState } from 'react'

/** Everything the fundraising panel needs, combined from the focused hooks. */
export function useFundraisingDashboardController() {
    const dateRange = useFundraisingDateRange()
    const displayOptions = useChartDisplayOptions()
    // Contribution forms the totals and chart are filtered to; empty for all.
    const [selectedForms, setSelectedForms] = useState<string[]>([])
    const stats = useFundraisingStats({ ...dateRange, forms: selectedForms })
    const chartView = useFundraisingChartView({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        committedPreset: dateRange.committedPreset,
        showFullXToDateSpan: displayOptions.showFullXToDateSpan,
        zoomEnabled: displayOptions.zoomEnabled,
        allTimeFirst: stats.allTimeFirst,
    })
    const chartData = useFundraisingChartData(
        chartView.chartBuckets,
        selectedForms
    )
    const formOptions = useChartFormOptions(
        dateRange.startDate,
        dateRange.endDate,
        selectedForms
    )

    return {
        ...dateRange,
        ...displayOptions,
        ...stats,
        ...chartView,
        ...chartData,
        selectedForms,
        setSelectedForms,
        formOptions,
    }
}
