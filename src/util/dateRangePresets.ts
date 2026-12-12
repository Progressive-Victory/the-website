import {
    formatRangeDate,
    formatRangeDates,
    isSameDate,
    isSameDay,
} from './dates'
import {
    addDays,
    endOfDay,
    inReportingZone,
    reportingDate,
    startOfDay,
} from './reportingTime'

export const DATE_PRESETS = [
    'All Time',
    'Year To Date',
    'Month To Date',
    'Last Month',
    'Week To Date',
    'Last 7 Days',
    'Today',
    'Yesterday',
] as const

export type DatePreset = (typeof DATE_PRESETS)[number]

export function getPresetRange(preset: DatePreset): [Date | null, Date | null] {
    const today = inReportingZone()

    switch (preset) {
        case 'All Time':
            return [null, null]
        case 'Year To Date':
            return [
                startOfDay(reportingDate(today.getFullYear(), 0, 1)),
                endOfDay(today),
            ]
        case 'Month To Date':
            return [
                startOfDay(
                    reportingDate(today.getFullYear(), today.getMonth(), 1)
                ),
                endOfDay(today),
            ]
        case 'Last Month': {
            const start = reportingDate(
                today.getFullYear(),
                today.getMonth() - 1,
                1
            )
            const end = reportingDate(today.getFullYear(), today.getMonth(), 0)
            return [startOfDay(start), endOfDay(end)]
        }
        case 'Week To Date': {
            const day = today.getDay()
            const diff = day === 0 ? 6 : day - 1
            const start = inReportingZone(today)
            start.setDate(today.getDate() - diff)
            return [startOfDay(start), endOfDay(today)]
        }
        case 'Last 7 Days': {
            const start = inReportingZone(today)
            start.setDate(today.getDate() - 6)
            return [startOfDay(start), endOfDay(today)]
        }
        case 'Today':
            return [startOfDay(today), endOfDay(today)]
        case 'Yesterday': {
            const yesterday = inReportingZone(today)
            yesterday.setDate(today.getDate() - 1)
            return [startOfDay(yesterday), endOfDay(yesterday)]
        }
    }
}

export const DATE_PRESET_OPTIONS = DATE_PRESETS.map((key) => ({
    key,
    getRange: () => getPresetRange(key),
}))

export function getResolvedPresetRange(
    preset: DatePreset,
    allTimeFirst?: Date | null
): [Date | null, Date | null] {
    let [start, end] = getPresetRange(preset)

    if (preset === 'All Time') {
        const today = inReportingZone()
        end = endOfDay(today)
        start = allTimeFirst ? startOfDay(allTimeFirst) : startOfDay(today)
    }

    return [start, end]
}

export function inferPresetFromRange(
    start: Date | null,
    end: Date | null,
    allTimeFirst?: Date | null
): DatePreset | null {
    if (!start || !end) return null

    for (const preset of DATE_PRESETS) {
        const [presetStart, presetEnd] = getResolvedPresetRange(
            preset,
            allTimeFirst
        )
        if (isSameDate(start, presetStart) && isSameDate(end, presetEnd)) {
            return preset
        }
    }

    return null
}

export function isXToDatePreset(
    preset: DatePreset | null
): preset is 'Year To Date' | 'Month To Date' | 'Week To Date' | 'Today' {
    return (
        preset === 'Year To Date' ||
        preset === 'Month To Date' ||
        preset === 'Week To Date' ||
        preset === 'Today'
    )
}

export function getExtendedEndForXToDatePreset(
    preset: 'Year To Date' | 'Month To Date' | 'Week To Date' | 'Today',
    start: Date | null,
    end: Date | null
): Date | null {
    if (!start || !end) return end

    if (preset === 'Today') {
        return endOfDay(start)
    }

    if (preset === 'Year To Date') {
        return endOfDay(reportingDate(start.getFullYear(), 11, 31))
    }

    if (preset === 'Month To Date') {
        return endOfDay(
            reportingDate(start.getFullYear(), start.getMonth() + 1, 0)
        )
    }

    const weekEnd = addDays(
        reportingDate(start.getFullYear(), start.getMonth(), start.getDate()),
        6
    )
    return endOfDay(weekEnd)
}

export type DateRangeKind = 'preset' | 'all' | 'both' | 'from' | 'until'

export function getDateRangeKind(
    committedPreset: DatePreset | null,
    startDate: Date | null,
    endDate: Date | null
): DateRangeKind {
    switch (true) {
        case !!committedPreset:
            return 'preset'
        case !!(startDate && endDate):
            return 'both'
        case !!startDate:
            return 'from'
        case !!endDate:
            return 'until'
        default:
            return 'all'
    }
}

export function getSelectedRangeLabel(
    committedPreset: DatePreset | null,
    startDate: Date | null,
    endDate: Date | null
) {
    const kind = getDateRangeKind(committedPreset, startDate, endDate)
    switch (kind) {
        case 'preset':
            return committedPreset!
        case 'both':
            return isSameDay(startDate!, endDate!)
                ? formatRangeDate(startDate!)
                : `${formatRangeDate(startDate!)} - ${formatRangeDate(endDate!)}`
        case 'from':
            return `From ${formatRangeDate(startDate!)}`
        case 'until':
            return `Until ${formatRangeDate(endDate!)}`
        case 'all':
            return 'All Time'
        default: {
            const _exhaustive: never = kind
            return _exhaustive
        }
    }
}

type ShiftUnit = 'month' | 'year'
interface DateRange {
    start: Date
    end: Date
}

const daysInMonth = (year: number, month: number) =>
    reportingDate(year, month + 1, 0).getDate()

// Calendar-aware, so the clock time survives DST changes and month ends map
// to month ends (Mar 31 -> Feb 28, Nov 30 -> Oct 31).
function shiftBack(date: Date, unit: ShiftUnit): Date {
    const shifted = inReportingZone(date)
    const day = shifted.getDate()
    const wasLastDay =
        day === daysInMonth(shifted.getFullYear(), shifted.getMonth())
    shifted.setDate(1)
    shifted.setMonth(shifted.getMonth() - (unit === 'month' ? 1 : 12))
    const lastDay = daysInMonth(shifted.getFullYear(), shifted.getMonth())
    shifted.setDate(wasLastDay ? lastDay : Math.min(day, lastDay))
    return shifted
}

const shiftRange = (unit: ShiftUnit) => (range: DateRange) => ({
    start: shiftBack(range.start, unit),
    end: shiftBack(range.end, unit),
})

// Monday = 0 ... Sunday = 6, matching the week presets.
const weekdayIndex = (date: Date) => (date.getDay() + 6) % 7

const PRESET_COMPARISON: Partial<
    Record<DatePreset, (range: DateRange) => DateRange>
> = {
    Today: shiftRange('month'),
    Yesterday: shiftRange('month'),
    'Month To Date': shiftRange('month'),
    'Last Month': shiftRange('month'),
    'Year To Date': shiftRange('year'),
    // The same weekdays in the week containing this date last month.
    'Week To Date': ({ end }) => {
        const anchor = shiftBack(end, 'month')
        const weekStart = startOfDay(addDays(anchor, -weekdayIndex(anchor)))
        return {
            start: weekStart,
            end: endOfDay(addDays(weekStart, weekdayIndex(end))),
        }
    },
    // Shift only the end so the comparison is always 7 days long.
    'Last 7 Days': ({ end }) => {
        const previousEnd = shiftBack(end, 'month')
        return {
            start: startOfDay(addDays(previousEnd, -6)),
            end: previousEnd,
        }
    },
}

/**
 * The period to compare a preset range against, about one month (or one
 * year for Year To Date) earlier. All Time and custom ranges have no
 * comparison.
 */
export function getComparisonRange(
    preset: DatePreset | null,
    start: Date | null,
    end: Date | null
): DateRange | null {
    const compare = preset ? PRESET_COMPARISON[preset] : undefined
    if (!compare || !start || !end) return null
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
        return null

    return compare({ start, end })
}

export function formatComparisonLabel(
    range: { start: Date; end: Date } | null
): string | undefined {
    if (!range) return undefined
    return `Compared with ${formatRangeDates(range.start, range.end)}`
}

export interface PeriodComparison {
    current: { label: string; amount: number }
    previous: { label: string; amount: number }
}

/** Both periods' values for a comparison tooltip, or null if either is missing. */
export function buildPeriodComparison(
    currentRange: DateRange | null | undefined,
    previousRange: DateRange | null,
    current: number | undefined,
    previous: number | undefined
): PeriodComparison | null {
    if (!currentRange || !previousRange) return null
    if (current == null || previous == null) return null
    if (!Number.isFinite(current) || !Number.isFinite(previous)) return null

    return {
        current: {
            label: formatRangeDates(currentRange.start, currentRange.end),
            amount: current,
        },
        previous: {
            label: formatRangeDates(previousRange.start, previousRange.end),
            amount: previous,
        },
    }
}

export function getComparisonChange(
    comparison: PeriodComparison | null
): number | null {
    if (!comparison) return null
    return comparison.current.amount - comparison.previous.amount
}

/**
 * The range to highlight in the date picker. All Time is stored without dates,
 * so show first donation → today once the first donation date is known.
 */
export function getPickerRange(
    draftPreset: DatePreset | null,
    draftStartDate: Date | null,
    draftEndDate: Date | null,
    allTimeFirst?: Date | null
): [Date | null, Date | null] {
    if (draftPreset === 'All Time' && allTimeFirst) {
        return getResolvedPresetRange('All Time', allTimeFirst)
    }
    return [draftStartDate, draftEndDate]
}
