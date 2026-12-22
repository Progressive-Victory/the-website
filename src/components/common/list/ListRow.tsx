'use client'

import {
    useListEditing,
    useListLoading,
    useListShowIcons,
    useListValueAlign,
    type ListRowValueAlign,
} from './ListContext'
import styles from './ListRow.module.css'
import skeleton from '@/components/common/Skeleton.module.css'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuCustom,
} from '@/components/common/dropdown'
import { cn } from '@/util'
import { useId, type ReactNode } from 'react'
import { FaRegDotCircle } from 'react-icons/fa'
import { HiOutlineInformationCircle } from 'react-icons/hi2'

const labelAlignClasses = {
    top: styles.labelTop,
    center: styles.labelCenter,
    bottom: styles.labelBottom,
}

const valueAlignClasses: Record<ListRowValueAlign, string> = {
    left: styles.valueLeft,
    center: styles.valueCenter,
    right: styles.valueRight,
}

const indicators = {
    required: {
        symbol: '*',
        title: 'Required Field',
        className: styles.required,
    },
    partiallyRequired: {
        symbol: '*',
        title: 'Partially Required Field',
        className: styles.partiallyRequired,
    },
    deprecated: {
        symbol: '**',
        title: 'Deprecated Field',
        className: styles.deprecated,
    },
    unsupported: {
        symbol: '*',
        title: 'Not Supported Yet',
        className: styles.unsupported,
    },
}

export type ListRowIndicator = keyof typeof indicators
export type ListRowLabelAlign = keyof typeof labelAlignClasses
export type ListRowIconLabelAlign = 'inline' | 'center'
export type { ListRowValueAlign }

const SKELETON_WIDTHS = ['45%', '60%', '35%', '70%', '50%']

export function ListRowSkeletonBar({ seed }: { seed: string }) {
    const hash = [...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0)

    return (
        <span
            className={skeleton.bar}
            style={{ width: SKELETON_WIDTHS[hash % SKELETON_WIDTHS.length] }}
        />
    )
}

const isEmptyValue = (value: ReactNode) =>
    value == null ||
    typeof value === 'boolean' ||
    (typeof value === 'string' && !value.trim())

export interface ListRowLabelProps {
    id?: string
    label: ReactNode
    iconLabel?: ReactNode
    iconLabelAlign?: ListRowIconLabelAlign
    sublabel?: ReactNode
    indicator?: ListRowIndicator
    labelAlign?: ListRowLabelAlign
    className?: string
}

function IndicatorMarker({ indicator }: { indicator: ListRowIndicator }) {
    const marker = indicators[indicator]

    return (
        <span
            tabIndex={0}
            aria-label={marker.title}
            data-indicator
            className={cn(styles.indicator, marker.className)}
        >
            {marker.symbol}
            <span role="tooltip" aria-hidden="true" className={styles.legend}>
                {Object.entries(indicators).map(([key, item]) => (
                    <span
                        key={key}
                        className={cn(
                            styles.legendItem,
                            key === indicator && styles.legendItemActive
                        )}
                    >
                        <span
                            className={cn(item.className, styles.legendSymbol)}
                        >
                            {item.symbol}
                        </span>
                        {item.title}
                    </span>
                ))}
            </span>
        </span>
    )
}

export function ListRowLabel({
    id,
    label,
    iconLabel,
    iconLabelAlign = 'inline',
    sublabel,
    indicator,
    labelAlign = 'center',
    className,
}: ListRowLabelProps) {
    const centered = iconLabelAlign === 'center'
    const text = (
        <>
            {label}
            {indicator && <IndicatorMarker indicator={indicator} />}
            {sublabel && <span className={styles.sublabel}>{sublabel}</span>}
        </>
    )

    return (
        <span
            id={id}
            data-align={labelAlign}
            className={cn(
                styles.label,
                labelAlignClasses[labelAlign],
                !!iconLabel && styles.labelWithIcon,
                !!iconLabel && centered && styles.labelIconCenter,
                className
            )}
        >
            {iconLabel ? (
                <>
                    <span className={styles.labelIcon}>{iconLabel}</span>
                    <span className={styles.labelText}>{text}</span>
                </>
            ) : (
                text
            )}
        </span>
    )
}

export interface ListRowBaseProps {
    label: ReactNode
    iconLabel?: ReactNode
    iconLabelAlign?: ListRowIconLabelAlign
    sublabel?: ReactNode
    editing?: boolean
    readOnly?: boolean
    muted?: boolean
    indicator?: ListRowIndicator
    labelAlign?: ListRowLabelAlign
    valueAlign?: ListRowValueAlign
    emptyLabel?: ReactNode
    details?:
        ReactNode | ((controls: { closeDropdown: () => void }) => ReactNode)
    className?: string
}

export interface ListRowProps extends ListRowBaseProps {
    value?: ReactNode
    invalid?: boolean
    editor?: ReactNode | ((labelId: string) => ReactNode)
    skeletonLines?: number
    defaultIcon?: ReactNode
}

interface ListRowSkeletonProps extends Pick<
    ListRowBaseProps,
    | 'label'
    | 'iconLabel'
    | 'iconLabelAlign'
    | 'indicator'
    | 'labelAlign'
    | 'className'
> {
    labelId: string
    valueAlign: ListRowValueAlign
    lines?: number
}

function ListRowSkeleton({
    labelId,
    label,
    iconLabel,
    iconLabelAlign,
    indicator,
    labelAlign,
    valueAlign,
    lines = 1,
    className,
}: ListRowSkeletonProps) {
    return (
        <div className={cn(styles.row, className)}>
            <ListRowLabel
                id={labelId}
                label={label}
                iconLabel={iconLabel}
                iconLabelAlign={iconLabelAlign}
                indicator={indicator}
                labelAlign={labelAlign}
            />
            <div
                data-align={valueAlign}
                className={cn(
                    styles.value,
                    styles.skeletonLines,
                    valueAlignClasses[valueAlign]
                )}
            >
                {Array.from({ length: lines }, (_, line) => (
                    <div key={line}>
                        <ListRowSkeletonBar seed={`${labelId}${line}`} />
                    </div>
                ))}
            </div>
        </div>
    )
}

function ListRowMenuButton({
    label,
    details,
    editing,
}: Pick<ListRowBaseProps, 'label' | 'details' | 'editing'>) {
    if (editing) return null
    if (!details) return null

    const title = typeof label === 'string' ? `${label} Details` : 'Details'

    return (
        <div className={styles.menuButton}>
            <DropdownButton
                buttonVariant="plain"
                className={styles.menuTrigger}
                title={title}
                aria-label={title}
                menu={({ closeDropdown }) => (
                    <DropdownMenu>
                        <DropdownMenuCustom>
                            {typeof details === 'function'
                                ? details({ closeDropdown })
                                : details}
                        </DropdownMenuCustom>
                    </DropdownMenu>
                )}
            >
                <HiOutlineInformationCircle size={23} />
            </DropdownButton>
        </div>
    )
}

export function ListRow({
    valueAlign: valueAlignProp,
    ...props
}: ListRowProps) {
    const {
        label,
        iconLabel,
        iconLabelAlign,
        sublabel,
        value,
        editor,
        invalid,
        editing,
        readOnly,
        muted,
        indicator,
        labelAlign,
        emptyLabel = 'None',
        details,
        skeletonLines,
        defaultIcon = <FaRegDotCircle />,
        className,
    } = props
    const labelId = useId()
    const isEditing = useListEditing(editing)
    const loading = useListLoading()
    const valueAlign = useListValueAlign(valueAlignProp)
    const icon =
        useListShowIcons() && (iconLabel === true ? defaultIcon : iconLabel)
    const showEditor = isEditing && !readOnly && editor != null
    const empty = ('value' in props || editor != null) && isEmptyValue(value)

    if (loading)
        return (
            <ListRowSkeleton
                labelId={labelId}
                label={label}
                iconLabel={icon}
                iconLabelAlign={iconLabelAlign}
                indicator={indicator}
                labelAlign={labelAlign}
                valueAlign={valueAlign}
                lines={skeletonLines}
                className={className}
            />
        )

    return (
        <div
            className={cn(
                styles.row,
                showEditor && styles.editing,
                showEditor && invalid && styles.invalid,
                className
            )}
        >
            <ListRowLabel
                id={labelId}
                label={label}
                iconLabel={icon}
                iconLabelAlign={iconLabelAlign}
                sublabel={sublabel}
                indicator={indicator}
                labelAlign={labelAlign}
            />
            <div
                data-align={valueAlign}
                className={cn(
                    styles.value,
                    valueAlignClasses[valueAlign],
                    muted && !showEditor && styles.muted,
                    empty && !showEditor && styles.muted
                )}
            >
                {showEditor
                    ? typeof editor === 'function'
                        ? editor(labelId)
                        : editor
                    : empty
                      ? emptyLabel
                      : value}
            </div>
            <ListRowMenuButton
                label={label}
                details={details}
                editing={showEditor}
            />
        </div>
    )
}
