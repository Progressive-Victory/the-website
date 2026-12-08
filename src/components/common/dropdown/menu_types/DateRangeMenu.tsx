'use client'

import { DateRangePicker } from '../mini_calendar'
import { useDropdown } from './DropdownButton'
import { DropdownMenu, type DropdownMenuProps } from './DropdownMenu'
import styles from './DropdownMenuDateRange.module.css'
import { cn } from '@/util'
import { useState, type ReactNode } from 'react'
import { FiCheck } from 'react-icons/fi'

/*
 * How To Use:
 *
 * DropdownMenuDateRange is a preset DropdownMenu for picking a date range:
 * presets on the left, a calendar on the right and a Select button. The
 * range being picked is kept inside the menu, so the caller only holds the
 * applied range and receives the new one in `onApply`. Use it as the `menu`
 * of a DropdownButton.
 *
 *
 *
 * DropdownMenuDateRangeProps:
 * - value: The applied range `{ start, end, preset }`. Its preset is checked.
 * - presets: `{ key, label?, getRange }[]`. A preset with no dates (e.g.
 *   All Time) is still a complete range.
 * - onApply: Called by Select with the picked range, then the menu closes.
 * - allowUnchanged: Let Select apply a range equal to `value`.
 * - maxDate: Latest selectable day. Defaults to today.
 * - getCalendarRange: Range to highlight on the calendar for the draft,
 *   e.g. to show dates for a preset stored without dates.
 * - inferPreset: Preset matching picked dates. Defaults to comparing each
 *   preset's range.
 * - toCalendarDate / fromCalendarStart / fromCalendarEnd: Convert between
 *   stored dates and the calendar's local days, e.g. for another time zone.
 * - label, className, align, narrowLayoutMode, fitToViewport: Passed to
 *   DropdownMenu.
 *
 *
 *
 * Example usage:
 *
 * <DropdownButton
 *     label={rangeLabel}
 *     menu={
 *         <DropdownMenuDateRange
 *             value={{ start, end, preset }}
 *             presets={[
 *                 { key: 'Today', getRange: () => [startOfToday, endOfToday] },
 *                 { key: 'All Time', getRange: () => [null, null] },
 *             ]}
 *             onApply={setRange}
 *         />
 *     }
 * />
 *
 */

export interface DateRangeValue<P extends string = string> {
    start: Date | null
    end: Date | null
    preset: P | null
}

export interface DateRangePreset<P extends string = string> {
    key: P
    label?: ReactNode
    getRange: () => [Date | null, Date | null]
}

export interface DropdownMenuDateRangeProps<P extends string> extends Pick<
    DropdownMenuProps,
    'label' | 'className' | 'align' | 'narrowLayoutMode' | 'fitToViewport'
> {
    value: DateRangeValue<P>
    presets: readonly DateRangePreset<P>[]
    onApply: (value: DateRangeValue<P>) => void
    allowUnchanged?: boolean
    maxDate?: Date
    getCalendarRange?: (draft: DateRangeValue<P>) => [Date | null, Date | null]
    inferPreset?: (start: Date | null, end: Date | null) => P | null
    toCalendarDate?: (date: Date) => Date
    fromCalendarStart?: (date: Date) => Date
    fromCalendarEnd?: (date: Date) => Date
}

const sameDate = (a: Date | null, b: Date | null) =>
    a === null || b === null ? a === b : a.getTime() === b.getTime()

const sameRange = <P extends string>(
    a: DateRangeValue<P>,
    b: DateRangeValue<P>
) =>
    a.preset === b.preset &&
    sameDate(a.start, b.start) &&
    sameDate(a.end, b.end)

const identity = (date: Date) => date

function matchPreset<P extends string>(
    presets: readonly DateRangePreset<P>[],
    start: Date | null,
    end: Date | null
): P | null {
    if (!start || !end) return null

    const match = presets.find((preset) => {
        const [presetStart, presetEnd] = preset.getRange()
        return sameDate(start, presetStart) && sameDate(end, presetEnd)
    })
    return match?.key ?? null
}

export function DropdownMenuDateRange<P extends string>({
    value,
    presets,
    onApply,
    allowUnchanged = false,
    maxDate,
    getCalendarRange,
    inferPreset,
    toCalendarDate = identity,
    fromCalendarStart = identity,
    fromCalendarEnd = identity,
    label = 'Select date range',
    className,
    ...menuProps
}: DropdownMenuDateRangeProps<P>) {
    const dropdown = useDropdown()
    const [draft, setDraft] = useState(value)

    const isComplete =
        draft.preset !== null || (draft.start !== null && draft.end !== null)
    const canApply = isComplete && (allowUnchanged || !sameRange(draft, value))
    const [calendarStart, calendarEnd] = getCalendarRange?.(draft) ?? [
        draft.start,
        draft.end,
    ]

    const pickDates = (pickedStart: Date | null, pickedEnd: Date | null) => {
        const start = pickedStart && fromCalendarStart(pickedStart)
        const end = pickedEnd && fromCalendarEnd(pickedEnd)
        const preset = inferPreset
            ? inferPreset(start, end)
            : matchPreset(presets, start, end)
        setDraft({ start, end, preset })
    }

    const apply = () => {
        if (!canApply) return
        onApply(draft)
        dropdown?.close()
    }

    return (
        <DropdownMenu
            {...menuProps}
            className={cn(styles.menu, className)}
            label={label}
            bodyClassName={styles.body}
            footerButtonLabel={
                draft.start && !draft.end ? 'Select End Date' : 'Select'
            }
            footerButtonDisabled={!canApply}
            footerButtonOnClick={apply}
        >
            <div className={styles.presets}>
                {presets.map((preset) => {
                    const isApplied = value.preset === preset.key
                    const isDraft = draft.preset === preset.key
                    return (
                        <button
                            key={preset.key}
                            type="button"
                            className={cn(
                                styles.preset,
                                isApplied && styles.presetApplied,
                                isDraft && styles.presetDraft
                            )}
                            onClick={() => {
                                const [start, end] = preset.getRange()
                                setDraft({ start, end, preset: preset.key })
                            }}
                            aria-pressed={isDraft}
                            aria-current={isApplied ? 'true' : undefined}
                        >
                            <span>{preset.label ?? preset.key}</span>
                            <span
                                className={styles.presetCheck}
                                aria-hidden="true"
                            >
                                {isApplied && <FiCheck size={14} />}
                            </span>
                        </button>
                    )
                })}
            </div>

            <DateRangePicker
                startDate={calendarStart && toCalendarDate(calendarStart)}
                endDate={calendarEnd && toCalendarDate(calendarEnd)}
                maxDate={maxDate}
                onRangeChange={pickDates}
            />
        </DropdownMenu>
    )
}
