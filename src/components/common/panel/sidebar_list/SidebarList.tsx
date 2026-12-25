import styles from './SidebarList.module.css'
import {
    DropdownMenuCheckboxGroup,
    DropdownMenuItem,
    DropdownMenuList,
    DropdownMenuRadioGroup,
    SearchBar,
    type MultiSelectOption,
    type SearchBarFilterContent,
} from '@/components/common'
import { cn } from '@/util'
import { type SearchRequest, SortDirection } from 'pv-contracts/requests'
import { useEffect, useState, type ReactNode } from 'react'
import {
    FaArrowDownWideShort,
    FaArrowsUpDown,
    FaFilter,
    FaListUl,
    FaMagnifyingGlass,
} from 'react-icons/fa6'
import {
    FiChevronLeft,
    FiChevronRight,
    FiChevronsLeft,
    FiChevronsRight,
} from 'react-icons/fi'
import type { IconType } from 'react-icons/lib'

export * from './SidebarBody'

export interface SidebarListFilterOption {
    value: string
    label: string
    options: MultiSelectOption[]
}

export type SortFieldKind = 'alphabetical' | 'chronological' | 'numeric' | 'age'

export interface SidebarListFieldOption {
    value: string
    label: string
    kind?: SortFieldKind
}

const SORT_DIRECTION_LABELS: Record<
    SortFieldKind | 'default',
    { direction: SortDirection; label: string }[]
> = {
    alphabetical: [
        { direction: SortDirection.ASC, label: 'A-Z' },
        { direction: SortDirection.DESC, label: 'Z-A' },
    ],
    chronological: [
        { direction: SortDirection.DESC, label: 'Newest' },
        { direction: SortDirection.ASC, label: 'Oldest' },
    ],
    numeric: [
        { direction: SortDirection.DESC, label: 'Highest' },
        { direction: SortDirection.ASC, label: 'Lowest' },
    ],
    age: [
        { direction: SortDirection.ASC, label: 'Oldest' },
        { direction: SortDirection.DESC, label: 'Youngest' },
    ],
    default: [
        { direction: SortDirection.ASC, label: 'Ascending' },
        { direction: SortDirection.DESC, label: 'Descending' },
    ],
}

export interface SidebarListFiltersProps {
    search: SearchRequest
    onSearch: (search: SearchRequest) => void
    options?: SidebarListFilterOption[]
    searchFieldOptions?: SidebarListFieldOption[]
    sortFieldOptions?: SidebarListFieldOption[]
    defaultSortField?: string
    showLimit?: boolean
    showSort?: boolean
    limitOptions?: number[]
}

export type SidebarListFiltersConfig = SidebarListFiltersProps

export function SidebarListFilters({
    search,
    onSearch,
    options = [],
    searchFieldOptions,
    sortFieldOptions,
    defaultSortField,
    showLimit = true,
    showSort = true,
    limitOptions = [5, 10, 25, 50, 100],
}: SidebarListFiltersProps) {
    const {
        query,
        searchField,
        sortField,
        limit,
        sort,
        page,
        ...activeFilters
    } = search as SearchRequest & Record<string, unknown>

    const handleChangeLimit = (nextLimit: number) => {
        onSearch({ ...search, limit: nextLimit, page: 0 })
    }

    const handleChangeSearchField = (nextSearchField: string | undefined) => {
        onSearch({ ...search, searchField: nextSearchField, page: 0 })
    }

    const handleChangeSortField = (option: SidebarListFieldOption) => {
        if (option.value === sortField) return
        onSearch({
            ...search,
            sortField: option.value,
            sort: SORT_DIRECTION_LABELS[option.kind ?? 'default'][0].direction,
            page: 0,
        })
    }

    const handleChangeSort = (nextSort: SortDirection) => {
        onSearch({ ...search, sort: nextSort, page: 0 })
    }

    const activeLimit = limit ?? 25

    const handleChangeFilter = (
        value: string,
        selected: (string | number)[]
    ) => {
        const nextFilters = {
            ...(activeFilters as Record<string, (string | number)[]>),
        }

        if (selected.length) nextFilters[value] = selected
        else delete nextFilters[value]

        onSearch({
            query,
            searchField,
            sortField,
            limit,
            sort,
            page,
            ...nextFilters,
        })
    }

    return (
        <DropdownMenuList>
            {!!searchFieldOptions?.length && (
                <FilterSubmenu
                    label="Search"
                    icon={<FaMagnifyingGlass />}
                    valueSet={searchField != null}
                >
                    {(closeMenu) => (
                        <DropdownMenuRadioGroup
                            value={searchField}
                            keepOpen
                            onValueChange={(next) => {
                                handleChangeSearchField(next)
                                closeMenu()
                            }}
                        >
                            {searchFieldOptions.map((option) => (
                                <DropdownMenuItem
                                    key={option.value}
                                    type="radio"
                                    value={option.value}
                                >
                                    {option.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    )}
                </FilterSubmenu>
            )}

            {(!!sortFieldOptions?.length || showSort) && (
                <SortSubmenu
                    sortFieldOptions={sortFieldOptions ?? []}
                    sortField={sortField}
                    defaultSortField={defaultSortField}
                    direction={sort ?? SortDirection.DESC}
                    showDirection={showSort}
                    onChangeSortField={handleChangeSortField}
                    onChangeDirection={handleChangeSort}
                />
            )}

            {showLimit && (
                <FilterSubmenu
                    label={`${activeLimit} per page`}
                    icon={<FaListUl />}
                >
                    {(closeMenu) => (
                        <DropdownMenuRadioGroup
                            value={activeLimit}
                            required
                            keepOpen
                            onValueChange={(next) => {
                                if (next) handleChangeLimit(next)
                                closeMenu()
                            }}
                        >
                            {limitOptions.map((option) => (
                                <DropdownMenuItem
                                    key={option}
                                    type="radio"
                                    value={option}
                                >
                                    {`${option} per page`}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    )}
                </FilterSubmenu>
            )}

            {options.map((option) => {
                const selected =
                    ((activeFilters as Record<string, unknown>)[
                        option.value
                    ] as (string | number)[] | undefined) ?? []

                return (
                    <FilterSubmenu
                        key={option.value}
                        label={option.label}
                        icon={<FaFilter />}
                        active={selected.length > 0}
                    >
                        {() => (
                            <DropdownMenuCheckboxGroup
                                value={selected}
                                onValueChange={(next) =>
                                    handleChangeFilter(option.value, next)
                                }
                            >
                                {option.options.map((item) => (
                                    <DropdownMenuItem
                                        key={String(item.value)}
                                        type="checkbox"
                                        value={item.value}
                                    >
                                        {item.label}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuCheckboxGroup>
                        )}
                    </FilterSubmenu>
                )
            })}
        </DropdownMenuList>
    )
}

function SortSubmenu({
    sortFieldOptions,
    sortField,
    defaultSortField,
    direction,
    showDirection,
    onChangeSortField,
    onChangeDirection,
}: {
    sortFieldOptions: SidebarListFieldOption[]
    sortField?: string
    defaultSortField?: string
    direction: SortDirection
    showDirection: boolean
    onChangeSortField: (option: SidebarListFieldOption) => void
    onChangeDirection: (direction: SortDirection) => void
}) {
    const hasFields = sortFieldOptions.length > 0
    const directionOptions =
        SORT_DIRECTION_LABELS[
            sortFieldOptions.find(({ value }) => value === sortField)?.kind ??
                'default'
        ]

    return (
        <>
            {hasFields && (
                <FilterSubmenu
                    label="Sort"
                    icon={<FaArrowDownWideShort />}
                    valueSet={
                        sortField != null && sortField !== defaultSortField
                    }
                >
                    {(closeMenu) => (
                        <DropdownMenuRadioGroup
                            value={sortField}
                            required
                            keepOpen
                            onValueChange={(next) => {
                                const option = sortFieldOptions.find(
                                    ({ value }) => value === next
                                )
                                if (option) onChangeSortField(option)
                                closeMenu()
                            }}
                        >
                            {sortFieldOptions.map((option) => (
                                <DropdownMenuItem
                                    key={option.value}
                                    type="radio"
                                    value={option.value}
                                >
                                    {option.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    )}
                </FilterSubmenu>
            )}
            {showDirection && (
                <FilterSubmenu label="Order" icon={<FaArrowsUpDown />}>
                    {(closeMenu) => (
                        <DropdownMenuRadioGroup
                            value={direction}
                            required
                            keepOpen
                            onValueChange={(next) => {
                                if (next) onChangeDirection(next)
                                closeMenu()
                            }}
                        >
                            {directionOptions.map((option) => (
                                <DropdownMenuItem
                                    key={option.direction}
                                    type="radio"
                                    value={option.direction}
                                >
                                    {option.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    )}
                </FilterSubmenu>
            )}
        </>
    )
}

function FilterSubmenu({
    label,
    icon,
    active = false,
    valueSet = false,
    children,
}: {
    label: ReactNode
    icon: ReactNode
    active?: boolean
    valueSet?: boolean
    children: (closeMenu: () => void) => ReactNode
}) {
    return (
        <DropdownMenuItem
            icon={icon}
            selected={active}
            className={cn(valueSet && styles.filterValueSet)}
            menu={({ closeMenu }) => (
                <DropdownMenuList>{children(closeMenu)}</DropdownMenuList>
            )}
        >
            {label}
        </DropdownMenuItem>
    )
}

export interface SidebarListSearchProps {
    search: SearchRequest
    onSearch: (search: SearchRequest) => void
    placeholder?: string
    inputId?: string
    resultCount?: number
    filterContent?: SearchBarFilterContent
}

export function SidebarListSearch({
    search,
    onSearch,
    placeholder = 'Search...',
    inputId = 'search',
    resultCount,
    filterContent,
}: SidebarListSearchProps) {
    const updateQuery = (query: string) =>
        onSearch({
            ...search,
            query,
            page: 0,
        })
    return (
        <div className={styles.searchInput}>
            <SearchBar
                name={inputId}
                id={inputId}
                placeholder={placeholder}
                aria-label={placeholder}
                searchbarStyle="rounded"
                value={search.query ?? ''}
                resultCount={resultCount}
                filterContent={filterContent}
                className={styles.sidebarSearchInput}
                onChange={(event) => updateQuery(event.currentTarget.value)}
                onClear={() => updateQuery('')}
            />
        </div>
    )
}

export interface SidebarListFooterProps {
    page?: number
    pageSize?: number
    count?: number
    isPending?: boolean
    onPageChange: (page: number) => void
}

export function SidebarListFooter({
    page = 0,
    pageSize = 25,
    count,
    isPending = false,
    onPageChange,
}: SidebarListFooterProps) {
    const [value, setValue] = useState('')

    const totalCount = count ?? 0
    const pageCount = Math.ceil(totalCount / pageSize)
    const canNavigate = pageCount > 1
    const maxPage = pageCount - 1

    const handleChangeValue = (nextValue: string) => {
        if (!nextValue || (/^\d+$/.test(nextValue) && nextValue.length < 10)) {
            setValue(nextValue)
        }
    }

    const handleSubmit = () => {
        const nextPage = +value - 1
        if (0 <= nextPage && nextPage <= maxPage) {
            onPageChange(nextPage)
        } else {
            setValue((page + 1).toString())
        }
    }

    useEffect(() => {
        setValue((page + 1).toString())
    }, [page])

    useEffect(() => {
        if (page < 0) onPageChange(0)
        else if (maxPage >= 0 && page > maxPage) onPageChange(maxPage)
    }, [page, maxPage, onPageChange])

    if (count == null) return null

    const startItem = page * pageSize + 1
    const endItem = Math.min((page + 1) * pageSize, totalCount)

    return (
        <div className={styles.pageSelectContainer}>
            <span className={styles.resultCount}>
                {totalCount === 0
                    ? 'No results'
                    : `Showing ${startItem}–${endItem} of ${totalCount.toLocaleString()} Results`}
            </span>
            <div className={styles.pageSelect}>
                <div className={styles.pageSelectButtons}>
                    <PaginationArrow
                        onClick={() => onPageChange(0)}
                        icon={FiChevronsLeft}
                        title="First"
                        enabled={canNavigate && page > 0}
                    />
                    <PaginationArrow
                        onClick={() => onPageChange(page - 1)}
                        icon={FiChevronLeft}
                        title="Previous"
                        enabled={canNavigate && page > 0}
                    />
                    <form
                        className={styles.pageSelectForm}
                        onSubmit={(event) => {
                            event.preventDefault()
                            handleSubmit()
                        }}
                    >
                        <input
                            id="page"
                            type="text"
                            value={value}
                            disabled={isPending}
                            onBlur={handleSubmit}
                            onChange={(event) =>
                                handleChangeValue(event.target.value)
                            }
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.currentTarget.blur()
                                }
                            }}
                            className={styles.pageSelectInput}
                        />
                        <input type="submit" hidden />
                        <span className={styles.pageSelectSpan}>
                            of{' '}
                            <span title={`${totalCount} total results`}>
                                {pageCount}
                            </span>
                        </span>
                    </form>
                    <PaginationArrow
                        onClick={() => onPageChange(page + 1)}
                        icon={FiChevronRight}
                        title="Next"
                        enabled={canNavigate && page < maxPage}
                    />
                    <PaginationArrow
                        onClick={() => onPageChange(maxPage)}
                        icon={FiChevronsRight}
                        title="Last"
                        enabled={canNavigate && page < maxPage}
                    />
                </div>
            </div>
        </div>
    )
}

interface PaginationArrowProps {
    onClick: () => void
    icon: IconType
    title: string
    enabled: boolean
}

function PaginationArrow({
    onClick,
    icon: Icon,
    title,
    enabled,
}: PaginationArrowProps) {
    return (
        <a
            className={cn(
                styles.arrow,
                enabled ? styles.enabled : styles.disabled
            )}
            onClick={() => enabled && onClick()}
            title={title}
        >
            <Icon size={20} />
        </a>
    )
}
