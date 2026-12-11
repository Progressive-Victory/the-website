export function isSameDate(a: Date | null, b: Date | null): boolean {
    if (a === null || b === null) return a === b
    return a.getTime() === b.getTime()
}

export function isSameDay(a: Date, b: Date) {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    )
}

export function formatRangeDate(date: Date): string {
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    })
}

export function formatRangeDates(start: Date, end: Date): string {
    return isSameDay(start, end)
        ? formatRangeDate(start)
        : `${formatRangeDate(start)} – ${formatRangeDate(end)}`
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
