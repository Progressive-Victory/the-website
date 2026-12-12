import { TZDate } from '@date-fns/tz'

/**
 * The agreed time zone for fundraising reporting. Using it instead of the
 * viewer's time zone means everyone sees the same days, bars and totals.
 */
export const REPORTING_TIME_ZONE = 'America/New_York'

/**
 * Like `new Date(year, month, day, ...)`, but in the reporting time zone. The
 * result's getters and setters (getDate, setMonth, ...) also use that zone.
 */
export function reportingDate(
    year: number,
    month: number,
    day = 1,
    hours = 0,
    minutes = 0,
    seconds = 0
): Date {
    return new TZDate(
        year,
        month,
        day,
        hours,
        minutes,
        seconds,
        0,
        REPORTING_TIME_ZONE
    )
}

/** The same instant (now by default), read and changed in the reporting zone. */
export function inReportingZone(
    value: Date | number | string = Date.now()
): Date {
    return new TZDate(new Date(value).getTime(), REPORTING_TIME_ZONE)
}

export function startOfDay(d: Date): Date {
    return reportingDate(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0)
}

export function endOfDay(d: Date): Date {
    return reportingDate(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59)
}

export function addDays(date: Date, days: number) {
    const d = inReportingZone(date)
    d.setDate(d.getDate() + days)
    return d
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
 * A reporting-zone date as a plain browser Date with the same wall-clock time,
 * for components (like the date picker) that work in the browser's zone.
 */
export function toBrowserWallClock(date: Date): Date {
    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        date.getHours(),
        date.getMinutes(),
        date.getSeconds()
    )
}
