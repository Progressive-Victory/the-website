import type { ChartGranularityMode } from '@/components/common/charts/timeBuckets'
import type { DateRangePreset } from '@/components/common/dropdown'
import {
    inReportingZone,
    REPORTING_TIME_ZONE,
    reportingDate,
} from '@/util/reportingTime'

export const PRESETS = [
    'All Time',
    'Year To Date',
    'Month To Date',
    'Last Month',
    'Week To Date',
    'Last 7 Days',
    'Today',
    'Yesterday',
] as const

export type Preset = (typeof PRESETS)[number]

export const CHART_GRANULARITY_LABELS: Record<ChartGranularityMode, string> = {
    auto: 'Auto',
    year: 'Years',
    quarter: 'Quarters',
    month: 'Months',
    week: 'Weeks',
    day: 'Days',
    hour: 'Hours',
}

export function formatCurrency(value?: number) {
    if (value == null || !Number.isFinite(value)) return '—'
    return value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })
}

export function formatCount(value?: number) {
    if (value == null || !Number.isFinite(value)) return '—'
    return value.toLocaleString('en-US')
}

export function formatCurrencyAxis(value: number, step: number): string {
    if (!Number.isFinite(value)) return ''
    let digits = 0
    if (step < 1) digits = 2
    else if (step < 10 && !Number.isInteger(step)) digits = 1

    if (value >= 1_000_000) {
        return `$${(value / 1_000_000).toLocaleString('en-US', {
            maximumFractionDigits: 1,
        })}M`
    }

    if (value >= 10_000) {
        return `$${Math.round(value / 1000).toLocaleString('en-US')}k`
    }

    return value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    })
}

export function formatCountAxis(value: number): string {
    if (!Number.isFinite(value)) return ''
    const rounded = Math.round(value)
    if (rounded >= 1_000_000) {
        return `${(rounded / 1_000_000).toLocaleString('en-US', {
            maximumFractionDigits: 1,
        })}M`
    }
    if (rounded >= 10_000) {
        return `${Math.round(rounded / 1000).toLocaleString('en-US')}k`
    }
    return rounded.toLocaleString('en-US')
}

export function formatDonationCountLabel(value?: number) {
    return `${formatCount(value)} ${value === 1 ? 'donation' : 'donations'}`
}

export function startOfDay(d: Date): Date {
    return reportingDate(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0)
}

export function endOfDay(d: Date): Date {
    return reportingDate(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59)
}

function isSameDate(a: Date | null, b: Date | null): boolean {
    if (a === null || b === null) return a === b
    return a.getTime() === b.getTime()
}

export function addDays(date: Date, days: number) {
    const d = inReportingZone(date)
    d.setDate(d.getDate() + days)
    return d
}

export function getPresetRange(preset: Preset): [Date | null, Date | null] {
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

export const FUNDRAISING_DATE_PRESETS: DateRangePreset<Preset>[] = PRESETS.map(
    (key) => ({ key, getRange: () => getPresetRange(key) })
)

export function getResolvedPresetRange(
    preset: Preset,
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
): Preset | null {
    if (!start || !end) return null

    for (const preset of PRESETS) {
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
    preset: Preset | null
): preset is 'Year To Date' | 'Month To Date' | 'Week To Date' | 'Today' {
    return (
        preset === 'Year To Date' ||
        preset === 'Month To Date' ||
        preset === 'Week To Date' ||
        preset === 'Today'
    )
}

export function getXToDatePeriodName(
    preset: Preset | null,
    granularityMode: ChartGranularityMode
): string {
    if (preset === 'Year To Date') return 'Year'
    if (preset === 'Month To Date') return 'Month'
    if (preset === 'Week To Date') return 'Week'
    if (preset === 'Today' && granularityMode === 'hour') return 'Hour'
    return 'Date'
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

export function formatRangeDate(date: Date): string {
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    })
}

export function isSameDay(a: Date, b: Date) {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    )
}

type RangeKind = 'preset' | 'all' | 'both' | 'from' | 'until'

function getRangeKind(
    committedPreset: Preset | null,
    startDate: Date | null,
    endDate: Date | null
): RangeKind {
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
    committedPreset: Preset | null,
    startDate: Date | null,
    endDate: Date | null
) {
    const kind = getRangeKind(committedPreset, startDate, endDate)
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

export function getRaisedKickerLabel(
    committedPreset: Preset | null,
    startDate: Date | null,
    endDate: Date | null
) {
    const kind = getRangeKind(committedPreset, startDate, endDate)
    switch (kind) {
        case 'preset':
            return `Total Raised ${committedPreset!}`
        case 'both':
            return `Total Raised ${formatRangeDate(startDate!)} - ${formatRangeDate(endDate!)}`
        case 'from':
            return `Total Raised From ${formatRangeDate(startDate!)}`
        case 'until':
            return `Total Raised Until ${formatRangeDate(endDate!)}`
        case 'all':
            return 'Total Raised All Time'
        default: {
            const _exhaustive: never = kind
            return _exhaustive
        }
    }
}

export function getPercentage(part: number, total: number): number | null {
    if (!Number.isFinite(total) || total <= 0) return null
    const pct = Math.round((part / total) * 100)
    return Number.isFinite(pct) ? pct : null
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
    Record<Preset, (range: DateRange) => DateRange>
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
    preset: Preset | null,
    start: Date | null,
    end: Date | null
): DateRange | null {
    const compare = preset ? PRESET_COMPARISON[preset] : undefined
    if (!compare || !start || !end) return null
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
        return null

    return compare({ start, end })
}

export function formatRangeDates(start: Date, end: Date): string {
    return isSameDay(start, end)
        ? formatRangeDate(start)
        : `${formatRangeDate(start)} – ${formatRangeDate(end)}`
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

const TIME_AGO_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 365 * 24 * 60 * 60],
    ['month', 30 * 24 * 60 * 60],
    ['week', 7 * 24 * 60 * 60],
    ['day', 24 * 60 * 60],
    ['hour', 60 * 60],
    ['minute', 60],
]

const timeAgoFormat = new Intl.RelativeTimeFormat('en-US', {
    numeric: 'always',
})

/** "just now", "5 minutes ago", "9 hours ago", "1 day ago", "3 weeks ago". */
export function formatTimeAgo(date: Date, now: Date = new Date()): string {
    const seconds = Math.max(0, (now.getTime() - date.getTime()) / 1000)
    const match = TIME_AGO_UNITS.find(([, size]) => seconds >= size)
    if (!match) return 'just now'

    const [unit, size] = match
    return timeAgoFormat.format(-Math.floor(seconds / size), unit)
}

/** Full date and time in the reporting time zone, e.g. for tooltips. */
export function formatReportingDateTime(date: Date): string {
    return date.toLocaleString('en-US', {
        timeZone: REPORTING_TIME_ZONE,
        dateStyle: 'medium',
        timeStyle: 'short',
    })
}

/**
 * The range to highlight in the date picker. All Time is stored without dates,
 * so show first donation → today once the first donation date is known.
 */
export function getPickerRange(
    draftPreset: Preset | null,
    draftStartDate: Date | null,
    draftEndDate: Date | null,
    allTimeFirst?: Date | null
): [Date | null, Date | null] {
    if (draftPreset === 'All Time' && allTimeFirst) {
        return getResolvedPresetRange('All Time', allTimeFirst)
    }
    return [draftStartDate, draftEndDate]
}
