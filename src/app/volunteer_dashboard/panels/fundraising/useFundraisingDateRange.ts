import {
    FUNDRAISING_DATE_PRESETS,
    endOfDay,
    getPickerRange,
    getPresetRange,
    getRaisedKickerLabel,
    getSelectedRangeLabel,
    inferPresetFromRange,
    isXToDatePreset,
    startOfDay,
    type Preset,
} from './fundraising.helpers'
import type {
    DateRangeValue,
    DropdownMenuDateRangeProps,
} from '@/components/common/dropdown'
import { toBrowserWallClock } from '@/util'
import { useMemo, useState } from 'react'

export type FundraisingDateRange = ReturnType<typeof useFundraisingDateRange>

/** The applied date range: a preset or custom dates. */
export function useFundraisingDateRange() {
    const [startDate, setStartDate] = useState(() => getPresetRange('Today')[0])
    const [endDate, setEndDate] = useState(() => getPresetRange('Today')[1])
    const [committedPreset, setCommittedPreset] = useState<Preset | null>(
        'Today'
    )

    const selectedRangeLabel = useMemo(
        () => getSelectedRangeLabel(committedPreset, startDate, endDate),
        [committedPreset, startDate, endDate]
    )

    const raisedKickerLabel = useMemo(
        () => getRaisedKickerLabel(committedPreset, startDate, endDate),
        [committedPreset, startDate, endDate]
    )

    const applyRange = ({ start, end, preset }: DateRangeValue<Preset>) => {
        setStartDate(start)
        setEndDate(end)
        setCommittedPreset(preset)
    }

    return {
        startDate,
        endDate,
        committedPreset,
        isAllTime: !startDate && !endDate,
        selectedRangeLabel,
        raisedKickerLabel,
        isXToDateSpanOptionRelevant: isXToDatePreset(committedPreset),
        applyRange,
    }
}

/** DropdownMenuDateRange props for a range, with dates in the reporting zone. */
export function getDateRangeMenuProps(
    range: FundraisingDateRange,
    allTimeFirst?: Date
): DropdownMenuDateRangeProps<Preset> {
    return {
        value: {
            start: range.startDate,
            end: range.endDate,
            preset: range.committedPreset,
        },
        presets: FUNDRAISING_DATE_PRESETS,
        onApply: range.applyRange,
        getCalendarRange: (draft) =>
            getPickerRange(draft.preset, draft.start, draft.end, allTimeFirst),
        inferPreset: (start, end) =>
            inferPresetFromRange(start, end, allTimeFirst),
        toCalendarDate: toBrowserWallClock,
        fromCalendarStart: startOfDay,
        fromCalendarEnd: endOfDay,
    }
}
