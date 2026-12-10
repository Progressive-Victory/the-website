'use client'

import styles from './Table.module.css'
import { cn } from '@/util'
import { SortDirection } from 'pv-contracts/requests'
import React, {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { FiChevronDown, FiChevronUp } from 'react-icons/fi'
import { MdDragIndicator } from 'react-icons/md'

/*
 * How To Use:
 *
 * This component is our standardized data table. You describe your data with a
 * list of column definitions and hand it an array of rows; the table handles
 * layout, sticky headers, sorting, per-cell dropdown menus, an inline edit
 * mode, and row virtualization for large datasets.
 *
 * The table is generic over your row type <T>, so every callback you provide
 * receives a fully typed row.
 *
 *
 *
 * TableProps<T>:
 * - columns: Column definitions, optionally grouped into categories.
 * - data: The rows to render.
 * - rowKey: Returns a stable unique key for each row.
 * - collapsedCategories: Keys of categories to render collapsed as dots.
 * - options: Feature toggles and their companion props. See TableOptions.
 * - footer: Rendered below the last row, inside the scroll container.
 * - sort / onSortChange: Pass both to sort on the server. The table shows `sort`
 *   in the headers, reports header clicks through `onSortChange`, and renders
 *   `data` in the order given instead of sorting it with `sortValue`.
 *
 *
 * TableOptions:
 * - editing: Swap in the editable cell renderers.
 * - zebra: Alternating row background colors.
 * - reorderable: Let header cells be dragged to reorder top-level entries.
 * - entryOrder: Entry ids (column key, or category label) in the desired order.
 * - onEntryOrderChange: Receives the new entry order after a drag.
 *
 *
 * Column<T>:
 * - key: Unique column identifier, also used as the sort key.
 * - header: Header label text.
 * - render: Cell content in view mode.
 * - renderEdit: Cell content in edit mode. Omit to lock the column while editing.
 * - width: CSS grid track width. Defaults to 10rem.
 * - allowOverflow: Let content escape the cell instead of being ellipsized.
 * - onCellClick: Called when the cell is activated by click or Enter/Space.
 * - menu: Dropdown content anchored under the cell, opened on activation.
 * - sortValue: Provide to make the column sortable by clicking its header.
 * - reorderable: Set false to pin the column in place while reordering.
 *
 *
 * ColumnCategory<T>:
 * - key: Category identifier, unique across all columns and categories.
 * - columns: The columns belonging to this category.
 * - collapsedWidth: Width used while collapsed. Defaults to 5rem.
 * - dotColor: Dot color per column while collapsed. Return null for a bullet.
 * - rowRender: Replaces the category's cells for a row with a single spanning cell.
 *   Return anything falsy to leave the row's cells alone.
 *
 *
 *
 * Example usage:
 *
 * import { Table, type ColumnEntry } from '@/components/common/table'
 *
 *
 * const columns: ColumnEntry<ExampleData>[] = [
 *     {
 *         key: 'name',
 *         header: 'Name',
 *         width: '14rem',
 *         render: (example) => example.name,
 *         renderEdit: (example) => <NameInput example={example} />,
 *         sortValue: (example) => example.name,
 *     },
 *     {
 *         key: 'contact',
 *         columns: [
 *             { key: 'email', header: 'Email', render: (e) => e.email },
 *             { key: 'phone', header: 'Phone', render: (e) => e.phone },
 *         ],
 *     },
 * ]
 *
 *
 * <Table
 *     columns={columns}
 *     data={examples}
 *     rowKey={(example) => example.id}
 *     options={{ zebra: true }}
 * />
 *
 */

const DEFAULT_COLUMN_WIDTH = '10rem'
const VIRTUALIZE_THRESHOLD = 60
const OVERSCAN = 10
const NO_COLLAPSED_CATEGORIES: string[] = []

export interface Column<T> {
    key: string
    header: string
    render: (row: T, index: number) => React.ReactNode
    renderEdit?: (row: T, index: number) => React.ReactNode
    width?: string
    allowOverflow?: boolean
    cellClassName?: (row: T, index: number) => string | undefined
    onCellClick?: (row: T, index: number) => void
    menu?: (row: T, controls: { closeDropdown: () => void }) => React.ReactNode
    sortValue?: (row: T) => string | number | boolean | null | undefined
    reorderable?: boolean
    skeleton?: SkeletonShape
}

export type SkeletonShape = 'text' | 'tag' | 'bool'

export interface ColumnCategory<T> {
    key: string
    columns: Column<T>[]
    collapsedWidth?: string
    dotColor?: (row: T, col: Column<T>) => string | null
    rowRender?: (row: T) => React.ReactNode
}

export type ColumnEntry<T> = Column<T> | ColumnCategory<T>

function isCategory<T>(entry: ColumnEntry<T>): entry is ColumnCategory<T> {
    return 'columns' in entry
}

const entryCells = (root: HTMLElement | null | undefined, entryKey: string) =>
    Array.from(
        root?.querySelectorAll<HTMLElement>(
            `[data-entry-id="${CSS.escape(entryKey)}"]`
        ) ?? []
    )

export interface TableOptions {
    editing?: boolean
    zebra?: boolean
    /** Distinct from Column.reorderable, which pins an individual column. */
    reorderable?: boolean
    entryOrder?: string[]
    onEntryOrderChange?: (order: string[]) => void
}

export interface TableSort {
    key: string
    direction: SortDirection
}

export interface TableProps<T> {
    columns: ColumnEntry<T>[]
    data: T[]
    rowKey: (row: T, index: number) => string | number
    collapsedCategories?: string[]
    options?: TableOptions
    footer?: React.ReactNode
    sort?: TableSort | null
    onSortChange?: (sort: TableSort) => void
    isScrollTarget?: (row: T) => boolean
    scrollToColumnKey?: string | string[]
    scrollToRowToken?: number
    loading?: boolean
    loadingLabel?: string
    placeholderRowCount?: number
    onPlaceholderVisible?: () => void
}

const SKELETON_ROW_COUNT = 12
const SKELETON_TEXT_WIDTHS = ['70%', '55%', '85%', '40%', '65%', '50%', '75%']

const skeletonShapeClass: Record<SkeletonShape, string | undefined> = {
    text: undefined,
    tag: styles.skeletonTag,
    bool: styles.skeletonBool,
}

function TableSkeletonRowInner<T>({
    index,
    visibleEntries,
    gridTemplateColumns,
    zebra,
    height,
}: {
    index: number
    visibleEntries: VisibleEntry<T>[]
    gridTemplateColumns: string
    zebra: boolean
    height?: number
}) {
    return (
        <div
            className={cn(
                styles.row,
                zebra && index % 2 === 1 && styles.rowAlt
            )}
            style={{ gridTemplateColumns, height }}
        >
            {visibleEntries.map((entry, column) => {
                const shape =
                    entry.type === 'group-collapsed'
                        ? 'tag'
                        : (entry.col?.skeleton ?? 'text')
                return (
                    <span
                        key={entry.col?.key ?? `group-${entry.category?.key}`}
                        className={styles.cell}
                    >
                        <span
                            className={cn(
                                styles.skeletonBar,
                                skeletonShapeClass[shape]
                            )}
                            style={
                                shape === 'text'
                                    ? {
                                          width: SKELETON_TEXT_WIDTHS[
                                              (index + column * 3) %
                                                  SKELETON_TEXT_WIDTHS.length
                                          ],
                                      }
                                    : undefined
                            }
                        />
                    </span>
                )
            })}
        </div>
    )
}

const TableSkeletonRow = React.memo(
    TableSkeletonRowInner
) as typeof TableSkeletonRowInner

type OpenCellSetter = React.Dispatch<React.SetStateAction<string | null>>

interface VisibleEntry<T> {
    type: 'column' | 'group-collapsed'
    col?: Column<T>
    category?: ColumnCategory<T>
    width: string
}

interface TableCellProps<T> {
    col: Column<T>
    row: T
    index: number
    editing: boolean
    isOpen: boolean
    cellId: string
    setOpenCell: OpenCellSetter
    dragging?: boolean
    entryId?: string
}

function TableCellInner<T>({
    col,
    row,
    index,
    editing,
    isOpen,
    cellId,
    setOpenCell,
    dragging = false,
    entryId: cellEntryId,
}: TableCellProps<T>) {
    const editable = editing && col.renderEdit != null
    const interactive = !editing && Boolean(col.menu ?? col.onCellClick)

    const onClose = useCallback(() => setOpenCell(null), [setOpenCell])

    const activate = () => {
        col.onCellClick?.(row, index)
        if (col.menu)
            setOpenCell((current) => (current === cellId ? null : cellId))
    }

    const content = editable
        ? col.renderEdit!(row, index)
        : col.render(row, index)

    return (
        <span
            className={cn(
                styles.cell,
                interactive && styles.clickable,
                editing && !editable && styles.lockedCell,
                dragging && styles.draggingCell,
                col.cellClassName?.(row, index)
            )}
            data-label={col.header}
            data-entry-id={cellEntryId}
            data-open-cell={isOpen ? 'true' : undefined}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-expanded={col.menu ? isOpen : undefined}
            onClick={interactive ? activate : undefined}
            onKeyDown={
                interactive
                    ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              activate()
                          }
                      }
                    : undefined
            }
        >
            {col.allowOverflow ? (
                content
            ) : (
                <span className={styles.cellContent}>{content}</span>
            )}
            {isOpen && col.menu && (
                <span
                    className={styles.menuAnchor}
                    data-open-cell="true"
                    onClick={(event) => event.stopPropagation()}
                >
                    {col.menu(row, { closeDropdown: onClose })}
                </span>
            )}
        </span>
    )
}

const TableCell = React.memo(TableCellInner) as typeof TableCellInner

interface TableRowProps<T> {
    row: T
    index: number
    rowId: string | number
    columns: ColumnEntry<T>[]
    visibleEntries: VisibleEntry<T>[]
    gridTemplateColumns: string
    editing: boolean
    zebra: boolean
    openColKey: string | null
    setOpenCell: OpenCellSetter
    draggingEntryId: string | null
}

function TableRowInner<T>({
    row,
    index,
    rowId,
    columns,
    visibleEntries,
    gridTemplateColumns,
    editing,
    zebra,
    openColKey,
    setOpenCell,
    draggingEntryId,
}: TableRowProps<T>) {
    const rowOverrides = new Map<string, React.ReactNode>()
    for (const entry of columns) {
        if (!isCategory(entry)) continue
        const override = entry.rowRender?.(row)
        if (override) rowOverrides.set(entry.key, override)
    }

    const rendered = new Set<string>()

    return (
        <div
            className={cn(
                styles.row,
                zebra && index % 2 === 1 && styles.rowAlt
            )}
            style={{ gridTemplateColumns }}
            data-table-row="true"
        >
            {visibleEntries.map((entry) => {
                if (entry.type === 'group-collapsed') {
                    const category = entry.category!
                    return (
                        <span
                            key={`group-${category.key}`}
                            data-entry-id={category.key}
                            className={cn(
                                styles.dotCell,
                                draggingEntryId === category.key &&
                                    styles.draggingCell
                            )}
                        >
                            {category.columns.map((col) => {
                                const color =
                                    category.dotColor?.(row, col) ?? null
                                if (color) {
                                    return (
                                        <span
                                            key={col.key}
                                            className={styles.dot}
                                            style={{ backgroundColor: color }}
                                        />
                                    )
                                }
                                return (
                                    <span
                                        key={col.key}
                                        className={styles.bullet}
                                    >
                                        &middot;
                                    </span>
                                )
                            })}
                        </span>
                    )
                }
                if (entry.category && rowOverrides.has(entry.category.key)) {
                    if (rendered.has(entry.category.key)) return null
                    rendered.add(entry.category.key)
                    const columnSpan = entry.category.columns.length
                    return (
                        <span
                            key={`override-${entry.category.key}`}
                            data-entry-id={entry.category.key}
                            className={cn(
                                styles.cell,
                                draggingEntryId === entry.category.key &&
                                    styles.draggingCell
                            )}
                            style={{ gridColumn: `span ${columnSpan}` }}
                        >
                            <span
                                className={cn(
                                    styles.cellContent,
                                    styles.overrideContent
                                )}
                            >
                                {rowOverrides.get(entry.category.key)}
                            </span>
                        </span>
                    )
                }
                const col = entry.col!
                return (
                    <TableCell
                        key={col.key}
                        col={col}
                        row={row}
                        index={index}
                        editing={editing}
                        isOpen={openColKey === col.key}
                        cellId={`${rowId}::${col.key}`}
                        setOpenCell={setOpenCell}
                        entryId={entry.category?.key ?? col.key}
                        dragging={
                            draggingEntryId === (entry.category?.key ?? col.key)
                        }
                    />
                )
            })}
        </div>
    )
}

const TableRow = React.memo(TableRowInner) as typeof TableRowInner

interface RowMetrics {
    rowHeight: number
    headerHeight: number
}

function useVirtualRange(
    containerRef: React.RefObject<HTMLDivElement | null>,
    { rowHeight, headerHeight }: RowMetrics,
    rowCount: number,
    enabled: boolean
) {
    const [range, setRange] = useState({ start: 0, end: rowCount })

    useEffect(() => {
        const container = containerRef.current

        if (!enabled || !container) {
            setRange({ start: 0, end: rowCount })
            return
        }

        let frame = 0

        const update = () => {
            frame = 0
            const offset = Math.max(0, container.scrollTop - headerHeight)
            const start = Math.max(0, Math.floor(offset / rowHeight) - OVERSCAN)
            const visible = Math.ceil(container.clientHeight / rowHeight)
            const end = Math.min(rowCount, start + visible + OVERSCAN * 2)

            setRange((current) =>
                current.start === start && current.end === end
                    ? current
                    : { start, end }
            )
        }

        const schedule = () => {
            if (frame === 0) frame = requestAnimationFrame(update)
        }

        update()
        container.addEventListener('scroll', schedule, { passive: true })
        const observer = new ResizeObserver(schedule)
        observer.observe(container)

        return () => {
            container.removeEventListener('scroll', schedule)
            observer.disconnect()
            if (frame !== 0) cancelAnimationFrame(frame)
        }
    }, [containerRef, rowHeight, headerHeight, rowCount, enabled])

    return range
}

function useTableSort(
    sort: TableSort | null | undefined,
    onSortChange: ((sort: TableSort) => void) | undefined
) {
    const [localSort, setLocalSort] = useState<TableSort | null>(null)
    const serverSorted = onSortChange != null
    const activeSort = serverSorted ? (sort ?? null) : localSort
    const sortKey = activeSort?.key ?? null
    const sortDir = activeSort?.direction ?? SortDirection.ASC

    const handleSort = (key: string) => {
        const next: TableSort = {
            key,
            direction:
                sortKey === key && sortDir === SortDirection.ASC
                    ? SortDirection.DESC
                    : SortDirection.ASC,
        }
        if (onSortChange) onSortChange(next)
        else setLocalSort(next)
    }

    return { serverSorted, sortKey, sortDir, handleSort }
}

export function Table<T>({
    columns,
    data,
    rowKey,
    collapsedCategories = NO_COLLAPSED_CATEGORIES,
    options,
    footer,
    sort,
    onSortChange,
    isScrollTarget,
    scrollToColumnKey,
    scrollToRowToken,
    loading = false,
    loadingLabel = 'Loading',
    placeholderRowCount = 0,
    onPlaceholderVisible,
}: TableProps<T>) {
    const {
        editing = false,
        zebra = false,
        reorderable = false,
        entryOrder,
        onEntryOrderChange,
    } = options ?? {}

    const { serverSorted, sortKey, sortDir, handleSort } = useTableSort(
        sort,
        onSortChange
    )
    const [openCell, setOpenCell] = useState<string | null>(null)
    const [draggingId, setDraggingId] = useState<string | null>(null)
    const [dropTarget, setDropTarget] = useState<{
        id: string
        after: boolean
    } | null>(null)
    const [hoveredEntryId, setHoveredEntryId] = useState<string | null>(null)
    const [handleOffsets, setHandleOffsets] = useState<Record<string, number>>(
        {}
    )
    const [metrics, setMetrics] = useState<RowMetrics>({
        rowHeight: 0,
        headerHeight: 0,
    })
    const containerRef = useRef<HTMLDivElement>(null)
    const headerRef = useRef<HTMLDivElement>(null)
    const handledScrollToken = useRef<number | undefined>(undefined)

    useEffect(() => {
        if (editing) setOpenCell(null)
    }, [editing])

    useEffect(() => {
        if (!openCell) return

        const onDocumentMouseDown = (event: MouseEvent) => {
            const target = event.target as HTMLElement | null
            if (target?.closest('[data-open-cell="true"]')) return
            setOpenCell(null)
        }

        const onDocumentKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpenCell(null)
        }

        document.addEventListener('mousedown', onDocumentMouseDown)
        document.addEventListener('keydown', onDocumentKeyDown)

        return () => {
            document.removeEventListener('mousedown', onDocumentMouseDown)
            document.removeEventListener('keydown', onDocumentKeyDown)
        }
    }, [openCell])

    const collapsedSet = useMemo(
        () => new Set(collapsedCategories),
        [collapsedCategories]
    )

    const orderedColumns = useMemo(() => {
        if (!entryOrder?.length) return columns
        const rank = new Map(entryOrder.map((id, index) => [id, index]))
        return [...columns].sort(
            (a, b) =>
                (rank.get(a.key) ?? Number.MAX_SAFE_INTEGER) -
                (rank.get(b.key) ?? Number.MAX_SAFE_INTEGER)
        )
    }, [columns, entryOrder])

    const setColumnDragImage = (
        event: React.DragEvent,
        entryKey: string
    ): void => {
        const container = containerRef.current
        if (!container) return

        const cells = entryCells(container, entryKey)
        if (cells.length === 0) return

        const view = container.getBoundingClientRect()
        const visible = cells
            .map((cell) => ({ cell, rect: cell.getBoundingClientRect() }))
            .filter(
                ({ rect }) =>
                    rect.bottom > view.top &&
                    rect.top < view.bottom &&
                    rect.right > view.left &&
                    rect.left < view.right
            )
        if (visible.length === 0) return

        const left = Math.min(...visible.map(({ rect }) => rect.left))
        const right = Math.max(...visible.map(({ rect }) => rect.right))
        const top = Math.min(...visible.map(({ rect }) => rect.top))
        const bottom = Math.min(
            Math.max(...visible.map(({ rect }) => rect.bottom)),
            view.bottom
        )

        const ghost = document.createElement('div')
        ghost.className = styles.dragGhost
        ghost.style.width = `${right - left}px`
        ghost.style.height = `${bottom - top}px`

        for (const { cell, rect } of visible) {
            const clone = cell.cloneNode(true) as HTMLElement
            const computed = window.getComputedStyle(cell)
            clone.classList.add(styles.dragGhostCell)
            clone.style.fontFamily = computed.fontFamily
            clone.style.fontSize = computed.fontSize
            clone.style.fontWeight = computed.fontWeight
            clone.style.fontStyle = computed.fontStyle
            clone.style.lineHeight = computed.lineHeight
            clone.style.letterSpacing = computed.letterSpacing
            clone.style.color = computed.color
            clone.style.left = `${rect.left - left}px`
            clone.style.top = `${rect.top - top}px`
            clone.style.width = `${rect.width}px`
            clone.style.height = `${rect.height}px`
            ghost.appendChild(clone)
        }

        document.body.appendChild(ghost)
        event.dataTransfer.setDragImage(
            ghost,
            event.clientX - left,
            event.clientY - top
        )
        requestAnimationFrame(() => ghost.remove())
    }

    const moveEntry = (fromId: string, toId: string, after: boolean) => {
        if (fromId === toId) return
        const ids = orderedColumns.map((entry) => entry.key)
        if (!ids.includes(fromId) || !ids.includes(toId)) return

        const next = ids.filter((id) => id !== fromId)
        const target = next.indexOf(toId)
        next.splice(after ? target + 1 : target, 0, fromId)
        onEntryOrderChange?.(next)
    }

    const flatColumns = useMemo(
        () =>
            orderedColumns.flatMap((entry) =>
                isCategory(entry) ? entry.columns : [entry]
            ),
        [orderedColumns]
    )

    const sortedData = useMemo(() => {
        const col = flatColumns.find((c) => c.key === sortKey)
        if (serverSorted || !col?.sortValue) return data

        const sorted = [...data].sort((a, b) => {
            const aVal = col.sortValue!(a)
            const bVal = col.sortValue!(b)
            if (aVal == null && bVal == null) return 0
            if (aVal == null) return 1
            if (bVal == null) return -1
            if (typeof aVal === 'string' && typeof bVal === 'string')
                return aVal.localeCompare(bVal, undefined, {
                    sensitivity: 'base',
                })
            if (aVal < bVal) return -1
            if (aVal > bVal) return 1
            return 0
        })

        return sortDir === SortDirection.DESC ? sorted.reverse() : sorted
    }, [data, flatColumns, sortKey, sortDir, serverSorted])

    const visibleEntries = useMemo(() => {
        const entries: VisibleEntry<T>[] = []
        for (const entry of orderedColumns) {
            if (isCategory(entry)) {
                if (collapsedSet.has(entry.key)) {
                    entries.push({
                        type: 'group-collapsed',
                        category: entry,
                        width: entry.collapsedWidth ?? '5rem',
                    })
                } else {
                    for (const col of entry.columns) {
                        entries.push({
                            type: 'column',
                            col,
                            category: entry,
                            width: col.width ?? DEFAULT_COLUMN_WIDTH,
                        })
                    }
                }
            } else {
                entries.push({
                    type: 'column',
                    col: entry,
                    width: entry.width ?? DEFAULT_COLUMN_WIDTH,
                })
            }
        }
        return entries
    }, [orderedColumns, collapsedSet])

    const gridTemplateColumns = visibleEntries.map((e) => e.width).join(' ')

    const rowCount = sortedData.length
    const hasRows = rowCount > 0
    const loadedRowCount = loading ? 0 : rowCount
    const totalRowCount =
        loadedRowCount + (loading ? SKELETON_ROW_COUNT : placeholderRowCount)

    useLayoutEffect(() => {
        const row =
            containerRef.current?.querySelector<HTMLElement>('[data-table-row]')
        const header = headerRef.current
        if (!row || !header) return

        const rowHeight = row.getBoundingClientRect().height
        const headerHeight = header.getBoundingClientRect().height

        setMetrics((current) =>
            current.rowHeight === rowHeight &&
            current.headerHeight === headerHeight
                ? current
                : { rowHeight, headerHeight }
        )
    }, [editing, visibleEntries, hasRows])

    useEffect(() => {
        if (
            scrollToRowToken == null ||
            scrollToRowToken === handledScrollToken.current ||
            isScrollTarget == null
        )
            return

        const container = containerRef.current
        if (!container || metrics.rowHeight <= 0) return

        const index = sortedData.findIndex(isScrollTarget)
        if (index === -1) return

        handledScrollToken.current = scrollToRowToken
        const top = index * metrics.rowHeight

        const columnSelector = [scrollToColumnKey ?? []]
            .flat()
            .map((key) => `[data-column-key="${CSS.escape(key)}"]`)
            .join(', ')
        const headerCell =
            columnSelector !== ''
                ? headerRef.current?.querySelector<HTMLElement>(columnSelector)
                : undefined
        let left = container.scrollLeft

        if (headerCell) {
            const cellRect = headerCell.getBoundingClientRect()
            const headerRect = headerRef.current!.getBoundingClientRect()
            left = cellRect.left - headerRect.left
        }

        container.scrollTo({ top, left, behavior: 'smooth' })
    }, [
        scrollToRowToken,
        isScrollTarget,
        scrollToColumnKey,
        sortedData,
        metrics.rowHeight,
    ])

    const { start, end } = useVirtualRange(
        containerRef,
        metrics,
        totalRowCount,
        metrics.rowHeight > 0 && totalRowCount > VIRTUALIZE_THRESHOLD
    )

    useEffect(() => {
        const container = containerRef.current
        if (
            !container ||
            !onPlaceholderVisible ||
            loadedRowCount === totalRowCount ||
            metrics.rowHeight <= 0
        )
            return

        const placeholderTop =
            metrics.headerHeight + loadedRowCount * metrics.rowHeight
        const check = () => {
            if (
                container.scrollTop + container.clientHeight * 2 >=
                placeholderTop
            )
                onPlaceholderVisible()
        }

        check()
        container.addEventListener('scroll', check, { passive: true })
        return () => container.removeEventListener('scroll', check)
    }, [onPlaceholderVisible, loadedRowCount, totalRowCount, metrics])

    useLayoutEffect(() => {
        const header = headerRef.current
        if (!reorderable || !header) return

        const offsets: Record<string, number> = {}
        for (const entry of visibleEntries) {
            const categoryKey = entry.category?.key
            if (
                entry.type !== 'column' ||
                !categoryKey ||
                offsets[categoryKey] != null
            )
                continue

            const cells = entryCells(header, categoryKey)
            if (cells.length < 2) continue

            const first = cells[0].getBoundingClientRect()
            const last = cells[cells.length - 1].getBoundingClientRect()
            offsets[categoryKey] = (last.right - first.left) / 2
        }

        setHandleOffsets((current) => {
            const keys = Object.keys(offsets)
            const unchanged =
                keys.length === Object.keys(current).length &&
                keys.every((key) => current[key] === offsets[key])
            return unchanged ? current : offsets
        })
    }, [reorderable, visibleEntries])
    return (
        <div
            className={styles.container}
            data-table-editing={editing || undefined}
            data-dropdown-boundary
            role={loading ? 'status' : undefined}
            aria-busy={loading || undefined}
            aria-label={loading ? loadingLabel : undefined}
            ref={containerRef}
        >
            <div
                className={styles.header}
                style={{ gridTemplateColumns }}
                data-dropdown-boundary-top
                ref={headerRef}
            >
                {visibleEntries.map((entry) => {
                    const dragId = entry.category?.key ?? entry.col?.key ?? ''
                    const groupColumns =
                        entry.type === 'column' && entry.category
                            ? entry.category.columns
                            : null
                    const isEntryStart =
                        !groupColumns || groupColumns[0] === entry.col
                    const isEntryEnd =
                        !groupColumns ||
                        groupColumns[groupColumns.length - 1] === entry.col
                    const entryReorderable =
                        reorderable &&
                        (entry.category != null ||
                            (entry.col?.reorderable ?? true))
                    const dropsOnRightHalf = (event: React.DragEvent) => {
                        const cells = entryCells(headerRef.current, dragId)
                        const first = cells[0]?.getBoundingClientRect()
                        const last =
                            cells[cells.length - 1]?.getBoundingClientRect()
                        const rect = event.currentTarget.getBoundingClientRect()
                        const left = first?.left ?? rect.left
                        const right = last?.right ?? rect.right
                        return event.clientX > (left + right) / 2
                    }
                    const dragProps = entryReorderable
                        ? {
                              draggable: true,
                              onMouseEnter: () => setHoveredEntryId(dragId),
                              onMouseLeave: () => setHoveredEntryId(null),
                              onDragStart: (event: React.DragEvent) => {
                                  setColumnDragImage(event, dragId)
                                  setDraggingId(dragId)
                              },
                              onDragEnd: () => {
                                  setDraggingId(null)
                                  setDropTarget(null)
                              },
                              onDragOver: (event: React.DragEvent) => {
                                  event.preventDefault()
                                  const after = dropsOnRightHalf(event)
                                  setDropTarget((current) =>
                                      current?.id === dragId &&
                                      current.after === after
                                          ? current
                                          : { id: dragId, after }
                                  )
                              },
                              onDrop: (event: React.DragEvent) => {
                                  event.preventDefault()
                                  if (draggingId)
                                      moveEntry(
                                          draggingId,
                                          dragId,
                                          dropsOnRightHalf(event)
                                      )
                                  setDraggingId(null)
                                  setDropTarget(null)
                              },
                          }
                        : {}

                    const getSharedClasses = () => {
                        const isDropTarget =
                            draggingId != null &&
                            dropTarget?.id === dragId &&
                            draggingId !== dragId

                        const dropClass = !isDropTarget
                            ? undefined
                            : dropTarget.after
                              ? isEntryEnd
                                  ? styles.dropAfter
                                  : undefined
                              : isEntryStart
                                ? styles.dropBefore
                                : undefined

                        return cn(
                            entryReorderable && styles.draggableHeader,
                            hoveredEntryId === dragId && styles.headerHovered,
                            draggingId === dragId && styles.draggingHeader,
                            dropClass
                        )
                    }

                    const renderCollapsedHeader = () => (
                        <span
                            key={`group-${entry.category!.key}`}
                            data-column-key={entry.category!.key}
                            data-entry-id={dragId}
                            className={cn(
                                styles.collapsedHeader,
                                getSharedClasses()
                            )}
                            {...dragProps}
                        >
                            {entryReorderable && (
                                <MdDragIndicator
                                    className={styles.dragHandle}
                                    aria-hidden="true"
                                />
                            )}
                        </span>
                    )

                    const renderColumnHeader = () => {
                        const col = entry.col!
                        return (
                            <span
                                key={col.key}
                                data-column-key={col.key}
                                data-entry-id={dragId}
                                className={cn(
                                    col.sortValue && styles.sortableHeader,
                                    getSharedClasses()
                                )}
                                onClick={
                                    col.sortValue
                                        ? () => handleSort(col.key)
                                        : undefined
                                }
                                {...dragProps}
                            >
                                {entryReorderable && isEntryStart && (
                                    <MdDragIndicator
                                        className={styles.dragHandle}
                                        style={
                                            handleOffsets[dragId] != null
                                                ? {
                                                      left: handleOffsets[
                                                          dragId
                                                      ],
                                                  }
                                                : undefined
                                        }
                                        aria-hidden="true"
                                    />
                                )}
                                <span className={styles.headerLabel}>
                                    {col.header}
                                    {col.sortValue && (
                                        <span className={styles.sortIcon}>
                                            {sortKey === col.key ? (
                                                sortDir ===
                                                SortDirection.ASC ? (
                                                    <FiChevronUp
                                                        strokeWidth={3}
                                                    />
                                                ) : (
                                                    <FiChevronDown
                                                        strokeWidth={3}
                                                    />
                                                )
                                            ) : (
                                                <FiChevronDown
                                                    strokeWidth={2}
                                                />
                                            )}
                                        </span>
                                    )}
                                </span>
                            </span>
                        )
                    }

                    if (entry.type === 'group-collapsed') {
                        return renderCollapsedHeader()
                    }
                    return renderColumnHeader()
                })}
            </div>

            {start > 0 && (
                <div
                    className={styles.spacer}
                    style={{ height: start * metrics.rowHeight }}
                />
            )}

            {Array.from({ length: end - start }, (_, offset) => {
                const index = start + offset
                if (index >= loadedRowCount)
                    return (
                        <TableSkeletonRow
                            key={`skeleton-${index}`}
                            index={index}
                            visibleEntries={visibleEntries}
                            gridTemplateColumns={gridTemplateColumns}
                            zebra={zebra}
                            height={metrics.rowHeight || undefined}
                        />
                    )

                const row = sortedData[index]
                const rowId = rowKey(row, index)
                const openPrefix = `${rowId}::`

                return (
                    <TableRow
                        key={rowId}
                        row={row}
                        index={index}
                        rowId={rowId}
                        columns={orderedColumns}
                        visibleEntries={visibleEntries}
                        gridTemplateColumns={gridTemplateColumns}
                        editing={editing}
                        zebra={zebra}
                        openColKey={
                            openCell?.startsWith(openPrefix)
                                ? openCell.slice(openPrefix.length)
                                : null
                        }
                        setOpenCell={setOpenCell}
                        draggingEntryId={draggingId}
                    />
                )
            })}

            {end < totalRowCount && (
                <div
                    className={styles.spacer}
                    style={{
                        height: (totalRowCount - end) * metrics.rowHeight,
                    }}
                />
            )}
            {!loading && footer}
        </div>
    )
}
