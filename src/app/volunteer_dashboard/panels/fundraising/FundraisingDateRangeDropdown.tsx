import {
    PRESETS,
    endOfDay,
    getPickerRange,
    getPresetRange,
    inferPresetFromRange,
    startOfDay,
} from './fundraising.helpers'
import styles from './page.module.css'
import type { FundraisingDateRange } from './useFundraisingDateRange'
import {
    DateRangePicker,
    DropdownButton,
    DropdownOverlay,
    type DropdownButtonVariant,
} from '@/components/common'
import { cn, toBrowserWallClock } from '@/util'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FiCheck } from 'react-icons/fi'

/** The date range trigger and its presets + calendar menu, for one range. */
export function FundraisingDateRangeDropdown({
    dateRange,
    allTimeFirst,
    id,
    className,
    buttonVariant = 'long',
    leadingIcon,
    narrowLayoutMode = 'container',
    fitToViewport = true,
    match,
}: {
    dateRange: FundraisingDateRange
    allTimeFirst?: Date
    id?: string
    className?: string
    buttonVariant?: DropdownButtonVariant
    leadingIcon?: ReactNode
    narrowLayoutMode?: 'container' | 'flow'
    /** Shift and shrink the menu to stay on screen, following scrolls. */
    fitToViewport?: boolean
    /** Follows another range until a range is picked here. */
    match?: {
        source: FundraisingDateRange
        active: boolean
        onChange: (active: boolean) => void
    }
}) {
    const {
        committedPreset,
        draftPreset,
        draftStartDate,
        draftEndDate,
        selectedRangeLabel,
        hasValidDraft,
        canApplyCustomRange,
        isAwaitingDraftEndDate,
        setStartDate,
        setEndDate,
        setCommittedPreset,
        setDraftPreset,
        setDraftStartDate,
        setDraftEndDate,
    } = dateRange

    const matchActive = match?.active === true
    const canApply = matchActive ? hasValidDraft : canApplyCustomRange
    const shownPreset = match?.active
        ? match.source.committedPreset
        : committedPreset

    const resetDraft = (source: FundraisingDateRange) => {
        setDraftStartDate(source.startDate)
        setDraftEndDate(source.endDate)
        setDraftPreset(source.committedPreset)
    }

    const [overlayMaxHeight, setOverlayMaxHeight] = useState<number>()
    const [overlayOffset, setOverlayOffset] = useState(0)
    const [isNarrowLayout, setIsNarrowLayout] = useState(false)
    const triggerRef = useRef<HTMLButtonElement | null>(null)
    const overlayRef = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        if (!fitToViewport) return

        const viewportPadding = 12
        const constrainedBottomMargin = 16
        const triggerGap = 6
        const narrowOverlayQuery = '(max-width: 53rem)'

        const updateOverlayPosition = () => {
            const trigger = triggerRef.current
            const overlay = overlayRef.current
            if (!trigger || !overlay) return

            const narrow = window.matchMedia(narrowOverlayQuery).matches
            setIsNarrowLayout(narrow)
            if (narrow) {
                setOverlayOffset(0)
                setOverlayMaxHeight(undefined)
                return
            }

            const triggerRect = trigger.getBoundingClientRect()
            const viewportHeight = window.innerHeight
            const naturalOverlayHeight = overlay.scrollHeight
            const naturalTop = triggerRect.bottom + triggerGap
            const naturalViewportBottom = viewportHeight - viewportPadding

            const naturalBottom = naturalTop + naturalOverlayHeight
            const shouldUseConstrainedBottomMargin =
                naturalBottom > naturalViewportBottom
            const viewportBottom =
                viewportHeight -
                viewportPadding -
                (shouldUseConstrainedBottomMargin ? constrainedBottomMargin : 0)

            const overflowBelow = Math.max(0, naturalBottom - viewportBottom)
            const maxUpwardShift = Math.max(0, naturalTop - viewportPadding)
            const upwardShift = Math.min(overflowBelow, maxUpwardShift)

            const shiftedTop = naturalTop - upwardShift
            const availableHeight = viewportBottom - shiftedTop

            setOverlayOffset(Math.floor(upwardShift))

            if (availableHeight >= naturalOverlayHeight) {
                setOverlayMaxHeight(undefined)
                return
            }

            setOverlayMaxHeight(Math.max(0, Math.floor(availableHeight)))
        }

        updateOverlayPosition()
        window.addEventListener('resize', updateOverlayPosition)
        window.addEventListener('scroll', updateOverlayPosition, true)

        return () => {
            window.removeEventListener('resize', updateOverlayPosition)
            window.removeEventListener('scroll', updateOverlayPosition, true)
        }
    }, [fitToViewport, draftStartDate, draftEndDate, committedPreset])

    const [pickerStartDate, pickerEndDate] = getPickerRange(
        draftPreset,
        draftStartDate,
        draftEndDate,
        allTimeFirst
    )

    const renderMenu = (closeDropdown: () => void) => (
        <DropdownOverlay
            ref={overlayRef}
            className={styles.customDateRangeBox}
            narrowLayoutMode={narrowLayoutMode}
            style={{
                maxHeight:
                    overlayMaxHeight != null
                        ? `${overlayMaxHeight}px`
                        : undefined,
                transform: `translateY(-${overlayOffset}px)`,
                marginTop:
                    isNarrowLayout && narrowLayoutMode === 'flow'
                        ? '0.35rem'
                        : undefined,
            }}
            label="Select date range"
            onClose={closeDropdown}
            body={
                <>
                    <div className={styles.dateRangePresetCol}>
                        {PRESETS.map((preset) => {
                            const isCommitted = shownPreset === preset
                            const isDraft = draftPreset === preset
                            return (
                                <button
                                    key={preset}
                                    type="button"
                                    className={cn(
                                        styles.dateRangePresetButton,
                                        isCommitted &&
                                            styles.dateRangePresetButtonCommitted,
                                        isDraft &&
                                            styles.dateRangePresetButtonDraft
                                    )}
                                    onClick={() => {
                                        // All Time has no date limits, so it never
                                        // waits on the first-donation date to load.
                                        const [s, e] = getPresetRange(preset)
                                        setDraftStartDate(s)
                                        setDraftEndDate(e)
                                        setDraftPreset(preset)
                                    }}
                                    aria-pressed={isDraft}
                                    aria-current={
                                        isCommitted ? 'true' : undefined
                                    }
                                >
                                    <span>{preset}</span>
                                    <span
                                        className={styles.dateRangePresetCheck}
                                        aria-hidden="true"
                                    >
                                        {isCommitted && <FiCheck size={14} />}
                                    </span>
                                </button>
                            )
                        })}
                    </div>

                    <DateRangePicker
                        startDate={
                            pickerStartDate &&
                            toBrowserWallClock(pickerStartDate)
                        }
                        endDate={
                            pickerEndDate && toBrowserWallClock(pickerEndDate)
                        }
                        onRangeChange={(
                            pickedStart: Date | null,
                            pickedEnd: Date | null
                        ) => {
                            // The picker works in the browser's zone; keep the
                            // picked calendar days, in the reporting zone.
                            const nextStartDate =
                                pickedStart && startOfDay(pickedStart)
                            const nextEndDate = pickedEnd && endOfDay(pickedEnd)
                            setDraftStartDate(nextStartDate)
                            setDraftEndDate(nextEndDate)
                            setDraftPreset(
                                inferPresetFromRange(
                                    nextStartDate,
                                    nextEndDate,
                                    allTimeFirst
                                )
                            )
                        }}
                    />
                </>
            }
            bodyClassName={styles.dateRangePopBody}
            footerButtonLabel={
                isAwaitingDraftEndDate ? 'Select End Date' : 'Select'
            }
            footerButtonDisabled={!canApply}
            footerButtonOnClick={() => {
                if (!canApply) return
                setStartDate(draftStartDate)
                setEndDate(draftEndDate)
                setCommittedPreset(draftPreset)
                match?.onChange(false)
                closeDropdown()
            }}
        />
    )

    return (
        <DropdownButton
            id={id}
            type="button"
            ref={triggerRef}
            className={className}
            buttonVariant={buttonVariant}
            leadingIcon={leadingIcon}
            label={
                match?.active
                    ? match.source.selectedRangeLabel
                    : selectedRangeLabel
            }
            onClick={() => resetDraft(match?.active ? match.source : dateRange)}
            menu={({ closeDropdown }) => renderMenu(closeDropdown)}
        />
    )
}
