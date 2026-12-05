import {
    getPresetRange,
    getRaisedKickerLabel,
    getSelectedRangeLabel,
    isXToDatePreset,
    type Preset,
} from './fundraising.helpers'
import { useMemo, useState } from 'react'

export type FundraisingDateRange = ReturnType<typeof useFundraisingDateRange>

/**
 * The applied date range (preset or custom dates) plus the draft range being
 * edited in the date picker before it's applied.
 */
export function useFundraisingDateRange() {
    const [startDate, setStartDate] = useState(() => getPresetRange('Today')[0])
    const [endDate, setEndDate] = useState(() => getPresetRange('Today')[1])
    const [committedPreset, setCommittedPreset] = useState<Preset | null>(
        'Today'
    )
    const [draftPreset, setDraftPreset] = useState<Preset | null>('Today')
    const [draftStartDate, setDraftStartDate] = useState(startDate)
    const [draftEndDate, setDraftEndDate] = useState(endDate)

    const selectedRangeLabel = useMemo(
        () => getSelectedRangeLabel(committedPreset, startDate, endDate),
        [committedPreset, startDate, endDate]
    )

    const raisedKickerLabel = useMemo(
        () => getRaisedKickerLabel(committedPreset, startDate, endDate),
        [committedPreset, startDate, endDate]
    )

    // All Time is valid without dates: it means no date limits.
    const hasValidDraft =
        draftPreset === 'All Time' || Boolean(draftStartDate && draftEndDate)
    const isDraftUnchanged =
        draftStartDate === startDate &&
        draftEndDate === endDate &&
        draftPreset === committedPreset

    return {
        startDate,
        endDate,
        committedPreset,
        draftPreset,
        draftStartDate,
        draftEndDate,
        isAllTime: !startDate && !endDate,
        selectedRangeLabel,
        raisedKickerLabel,
        hasValidDraft,
        isAwaitingDraftEndDate: Boolean(draftStartDate && !draftEndDate),
        canApplyCustomRange: hasValidDraft && !isDraftUnchanged,
        isXToDateSpanOptionRelevant: isXToDatePreset(committedPreset),
        setStartDate,
        setEndDate,
        setCommittedPreset,
        setDraftPreset,
        setDraftStartDate,
        setDraftEndDate,
    }
}
