"use client"

import type { useRender } from "@base-ui/react/use-render"
import {
  type Cell,
  type Column,
  type ColumnDef,
  type ColumnVisibilityState,
  type DisplayColumnDef,
  FlexRender,
  functionalUpdate,
  type Header,
  type Row,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type Table as ReactTable,
  type TableOptions,
  type Updater,
  useTable,
} from "@tanstack/react-table"
import {
  createContext,
  type ReactNode,
  type MouseEvent as ReactMouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { DataTableRowWrapperContext } from "../../lib/data-table-row"
import {
  changeDataTableState,
  clampPage,
  DATA_TABLE_FEATURES,
  type DataTableFeatures,
  type DataTableState,
  DEFAULT_PER_PAGE,
  formatRowSetKey,
  getPageCount,
  getColumnVisibilityChoices,
  getDefaultColumnVisibility,
  readColumnVisibility,
  writeColumnVisibility,
} from "../../lib/data-table-state"
import type { DataTableChangeOptions } from "../../lib/data-table-types"
import { ChevronDownIcon } from "../../lib/icons"
import { cn } from "../../lib/variants"
import { Button } from "../primitives/button"
import { Menu, MenuCheckboxItem, MenuContent, MenuTrigger } from "../primitives/menu"
import { BulkActionBar } from "./bulk-action-bar"
import { Pagination, PaginationInfinite, type PaginationLabels } from "./pagination"
import {
  Table,
  TableActionsCell,
  TableBody,
  TableCheckboxCell,
  type TableColumn,
  TableColumnScope,
  TableHead,
  TableHeader,
  type TableProps,
  TableRow,
  type TableRowProps,
  TableRowLink,
  TableSkeletonRow,
} from "./table"

const SELECT_COLUMN_ID = "select"

const MORE_ROWS = 3

/** Override any of the default English labels. */
export interface DataTableLabels {
  selectAll: string
  selectRow: (name: string) => string
  columns: string
  /** Receives the formatted count of loaded rows. */
  rowCount: (count: string) => ReactNode
  /** Receives the formatted count of selected rows. */
  selected: (count: string) => ReactNode
  /** Accessible name for the bulk action bar. */
  selection: string
  clearSelection: string
  loadingMore: ReactNode
  endOfList: ReactNode
  pagination?: Partial<PaginationLabels>
}

export type { DataTableChangeOptions } from "../../lib/data-table-types"

const STATIC_STATE: DataTableState = {}

function ignoreStateChange() {}

const DATA_TABLE_LABELS: DataTableLabels = {
  selectAll: "Select all",
  selectRow: name => `Select ${name}`,
  columns: "Columns",
  rowCount: count => `${count} rows`,
  selected: count => `${count} selected`,
  selection: "Selection",
  clearSelection: "Clear selection",
  loadingMore: "Loading more…",
  endOfList: "End of list",
}

interface DataTablePages {
  type: "pages"
  /**
   * Total matching rows. Use `undefined` until the total is known to hide the footer and preserve
   * the requested page.
   */
  total: number | undefined
  /** Omit to hide the page size selector. */
  perPageOptions?: readonly number[]
}

interface DataTableInfinite {
  type: "infinite"
  hasMore: boolean
  isLoadingMore: boolean
  /** Asks for the next batch. Pass a stable callback. */
  onLoadMore: () => void
  /** Set to `false` after a failed request to prevent automatic retries. */
  enabled?: boolean
  /** Defaults to the number of loaded rows. */
  count?: ReactNode
}

export type DataTablePagination = DataTablePages | DataTableInfinite

export interface DataTableToolbarContext {
  state: DataTableState
  /** Search and filter changes reset the page to 1. */
  setState: (change: Partial<DataTableState>) => void
  /** Pass this visibility menu to the toolbar's `end` slot. */
  columnPicker: ReactNode
}

export interface DataTableProps<TData extends RowData> extends Pick<
  TableProps,
  "variant" | "layout" | "className" | "containerClassName"
> {
  /** Build with `createDataTableColumnHelper` and keep the array stable. */
  columns: TableOptions<DataTableFeatures, TData>["columns"]
  /**
   * Pass a stable array of rows in display order, including all loaded batches for infinite
   * scrolling.
   */
  data: TData[]
  /** Stable key for row selection. */
  getRowId: (row: TData) => string
  /** Names the row in its selection checkbox. Defaults to the row ID. */
  getRowLabel?: (row: TData) => string
  "aria-label": string
  /**
   * Omit with `onStateChange` for static tables. Pages start at 1 and reset on changes to sort,
   * search, filters or page size.
   */
  state?: DataTableState
  onStateChange?: (state: DataTableState, options: DataTableChangeOptions) => void
  pagination?: DataTablePagination
  /** Shows skeletons on first load and dims existing rows during updates. */
  loading?: boolean
  /** Number of placeholder rows on first load. Defaults to 5. */
  skeletonRows?: number
  /** Replaces missing rows with an empty, filtered or error message. */
  message?: ReactNode
  /** Makes the whole row clickable via `DataTableRowLink`. */
  getRowHref?: (row: TData) => string | undefined
  /** Receives the row's `href` for client-side routing. */
  renderRowLink?: useRender.ComponentProps<"a">["render"]
  /** Dims the row except for the menu and checkbox. */
  isRowInactive?: (row: TData) => boolean
  /** Adds checkboxes. Return `false` to disable selection for a row. */
  enableRowSelection?: boolean | ((row: TData) => boolean)
  /** Renders actions while rows are selected. */
  bulkActions?: (rows: TData[], clear: () => void) => ReactNode
  /** Persists column visibility under this key in `localStorage`. */
  storageKey?: string
  toolbar?: (context: DataTableToolbarContext) => ReactNode
  size?: TableRowProps["size"]
  format?: (value: number) => string
  labels?: Partial<DataTableLabels>
}

type DataTableActionsColumnOptions<TData extends RowData> = Pick<
  DisplayColumnDef<DataTableFeatures, TData>,
  "id" | "enableHiding" | "meta"
>

/**
 * Wraps each row’s actions in `TableActionsCell`. Return `null` to leave the cell empty.
 * The `menu` column reserves 3.5rem and skips the loading placeholder.
 * `meta.label` replaces “Actions” in the hidden heading and column picker.
 * A custom label or `meta.hidden: true` adds the column to the picker. Override with `enableHiding`.
 */
export function createDataTableActionsColumn<TData extends RowData>(
  renderActions: (record: TData) => ReactNode,
  { id = "menu", meta = {}, enableHiding }: DataTableActionsColumnOptions<TData> = {},
): DisplayColumnDef<DataTableFeatures, TData> {
  const customLabel = meta.label?.trim() ?? ""
  const label = customLabel || "Actions"

  return {
    id,
    enableHiding: enableHiding ?? (meta.hidden === true || !!customLabel),
    header: () => <span className="sr-only">{label}</span>,
    meta: {
      ...meta,
      label,
      align: meta.align ?? "end",
      width: meta.width ?? "3.5rem",
      skeleton: meta.skeleton ?? false,
    },
    cell: ({ row }) => <TableActionsCell>{renderActions(row.original)}</TableActionsCell>,
  }
}

interface SelectionValue {
  labels: Pick<DataTableLabels, "selectAll" | "selectRow">
  getRowLabel?: (row: unknown) => string
  /** Shift-click extends the selection to a range. */
  setRange: (range: boolean) => void
  isRange: () => boolean
}

const SelectionContext = createContext<SelectionValue>({
  labels: DATA_TABLE_LABELS,
  setRange: () => {},
  isRange: () => false,
})

interface RowLinkValue {
  href?: string
  render?: useRender.ComponentProps<"a">["render"]
}

const RowLinkContext = createContext<RowLinkValue>({})

interface DataTableRowLinkProps {
  className?: string
  children: ReactNode
}

/** Links the whole row when `getRowHref` returns a URL. Otherwise renders plain text. */
export function DataTableRowLink({ className, children }: DataTableRowLinkProps) {
  const { href, render } = use(RowLinkContext)

  if (!href) return <span className={cn("truncate", className)}>{children}</span>

  return (
    <TableRowLink href={href} render={render} className={className}>
      {children}
    </TableRowLink>
  )
}

function getMeta<TData extends RowData>(column: {
  columnDef: ColumnDef<DataTableFeatures, TData, unknown>
}) {
  return column.columnDef.meta ?? {}
}

function getSortOrder(sorted: false | "asc" | "desc") {
  if (!sorted) return "none"
  return sorted === "asc" ? "ascending" : "descending"
}

function formatColumnLabel<TData extends RowData>(
  column: Column<DataTableFeatures, TData, unknown>,
) {
  const { header } = column.columnDef
  return getMeta(column).label ?? (typeof header === "string" ? header : column.id)
}

// Always list hidden columns so users can restore them.
function isPickable<TData extends RowData>(column: Column<DataTableFeatures, TData, unknown>) {
  if (!column.getCanHide()) return false
  const { header, enableHiding } = column.columnDef
  return (
    enableHiding === true ||
    !column.getIsVisible() ||
    !!getMeta(column).label ||
    (typeof header === "string" && !!header)
  )
}

interface HeadProps<TData extends RowData> {
  header: Header<DataTableFeatures, TData, unknown>
  canSort: boolean
}

function DataTableHead<TData extends RowData>({ header, canSort }: HeadProps<TData>) {
  const { column } = header
  const meta = getMeta(column)
  const { align, priority } = meta
  const sortable = canSort ? meta.sortable : undefined
  const sorted = column.getIsSorted()

  function onSort() {
    column.toggleSorting(sorted ? sorted === "asc" : sortable === "descending")
  }

  if (column.id === SELECT_COLUMN_ID) return <FlexRender header={header} />

  return (
    <TableHead
      align={align}
      priority={priority}
      sort={sortable ? getSortOrder(sorted) : undefined}
      onSort={sortable ? onSort : undefined}
    >
      <FlexRender header={header} />
    </TableHead>
  )
}

interface SelectHeadProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData>
}

function SelectHead<TData extends RowData>({ table }: SelectHeadProps<TData>) {
  const { labels } = use(SelectionContext)

  return (
    <TableCheckboxCell
      header
      label={labels.selectAll}
      checked={table.getIsAllPageRowsSelected()}
      indeterminate={table.getIsSomePageRowsSelected()}
      onCheckedChange={checked => table.toggleAllPageRowsSelected(checked)}
    />
  )
}

interface SelectCellProps<TData extends RowData> {
  row: Row<DataTableFeatures, TData>
}

function SelectCell<TData extends RowData>({ row }: SelectCellProps<TData>) {
  const { labels, getRowLabel, setRange, isRange } = use(SelectionContext)

  return (
    <TableCheckboxCell
      label={labels.selectRow(getRowLabel?.(row.original) ?? row.id)}
      checked={row.getIsSelected()}
      disabled={!row.getCanSelect()}
      onClickCapture={(event: ReactMouseEvent) => setRange(event.shiftKey)}
      onKeyDownCapture={(event: ReactKeyboardEvent) => setRange(event.shiftKey)}
      onCheckedChange={checked =>
        row.getToggleSelectedHandler()({ target: { checked }, shiftKey: isRange() })
      }
    />
  )
}

interface CellProps<TData extends RowData> {
  cell: Cell<DataTableFeatures, TData, unknown>
}

function DataTableCell<TData extends RowData>({ cell }: CellProps<TData>) {
  const { align, priority } = getMeta(cell.column)

  return (
    <TableColumnScope align={align} priority={priority}>
      <FlexRender cell={cell} />
    </TableColumnScope>
  )
}

interface DataTableRowProps<TData extends RowData> {
  row: Row<DataTableFeatures, TData>
  label: string
  size: TableRowProps["size"]
  inactive?: boolean
  href?: string
  render?: useRender.ComponentProps<"a">["render"]
}

function DataTableRow<TData extends RowData>({
  row,
  label,
  size,
  inactive,
  href,
  render,
}: DataTableRowProps<TData>) {
  const link = useMemo(() => ({ href, render }), [href, render])
  const Wrapper = use(DataTableRowWrapperContext)

  function drawRow(props?: Partial<TableRowProps>) {
    return (
      <TableRow {...props} size={size} selected={row.getIsSelected()} inactive={inactive}>
        {row.getVisibleCells().map(cell => (
          <DataTableCell key={cell.id} cell={cell} />
        ))}
      </TableRow>
    )
  }

  return (
    <RowLinkContext value={link}>
      {Wrapper ? (
        // The wrapper comes from context and keeps its identity across renders.
        // oxlint-disable-next-line react/static-components
        <Wrapper rowId={row.id} label={label}>
          {drawRow}
        </Wrapper>
      ) : (
        drawRow()
      )}
    </RowLinkContext>
  )
}

/**
 * Renders TanStack Table columns with optional sorting, pagination and row selection. Handle state
 * changes in the app and supply the resulting rows.
 */
export function DataTable<TData extends RowData>({
  columns,
  data,
  getRowId,
  getRowLabel,
  "aria-label": ariaLabel,
  state = STATIC_STATE,
  onStateChange: onStateChangeProp,
  pagination,
  loading = false,
  skeletonRows = 5,
  message,
  getRowHref,
  renderRowLink,
  isRowInactive,
  enableRowSelection,
  bulkActions,
  storageKey,
  toolbar,
  size = "default",
  format = String,
  labels: labelsProp,
  variant,
  layout,
  className,
  containerClassName,
}: DataTableProps<TData>) {
  const labels = { ...DATA_TABLE_LABELS, ...labelsProp }
  const onStateChange = onStateChangeProp ?? ignoreStateChange
  const tableRef = useRef<HTMLTableElement>(null)
  const rangeRef = useRef(false)

  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [visibilityChoices, setVisibilityChoices] = useState<ColumnVisibilityState>({})

  const rowSetKey = formatRowSetKey(state)
  const [selectionKey, setSelectionKey] = useState(rowSetKey)
  const selectable = Boolean(enableRowSelection)

  // Read stored preferences after hydration to match the server's first render.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (storageKey) setVisibilityChoices(readColumnVisibility(storageKey))
  }, [storageKey])

  const sorting: SortingState = state.sort ? [state.sort] : []

  function setState(change: Partial<DataTableState>) {
    onStateChange(changeDataTableState(state, change), { replace: false })
  }

  function onSortingChange(updater: Updater<SortingState>) {
    const [sort] = functionalUpdate(updater, sorting)
    setState({ sort })
  }

  const defaultVisibility = useMemo(() => getDefaultColumnVisibility(columns), [columns])
  const columnVisibility = { ...defaultVisibility, ...visibilityChoices }

  function onColumnVisibilityChange(updater: Updater<ColumnVisibilityState>) {
    const next = functionalUpdate(updater, columnVisibility)
    const choices = getColumnVisibilityChoices(next, defaultVisibility)
    setVisibilityChoices(choices)
    if (storageKey) writeColumnVisibility(storageKey, choices)
  }

  const allColumns = useMemo(() => {
    if (!selectable) return columns

    const select: ColumnDef<DataTableFeatures, TData, unknown> = {
      id: SELECT_COLUMN_ID,
      enableHiding: false,
      enableSorting: false,
      meta: { width: "2.25rem", skeleton: false },
      header: ({ table }) => <SelectHead table={table} />,
      cell: ({ row }) => <SelectCell row={row} />,
    }
    return [select, ...columns]
  }, [columns, selectable])

  const table = useTable({
    features: DATA_TABLE_FEATURES,
    columns: allColumns,
    data,
    getRowId,
    state: { sorting, rowSelection, columnVisibility },
    onSortingChange,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange,
    manualSorting: true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    enableRowSelection:
      typeof enableRowSelection === "function"
        ? row => enableRowSelection(row.original)
        : selectable,
  })

  // Range selection only applies to the current set of rows.
  if (selectionKey !== rowSetKey) {
    setSelectionKey(rowSetKey)
    table.resetRowSelection(true)
  }

  function clearSelection() {
    table.resetRowSelection(true)
  }

  const selection: SelectionValue = {
    labels,
    getRowLabel: getRowLabel as SelectionValue["getRowLabel"],
    setRange: range => {
      rangeRef.current = range
    },
    isRange: () => rangeRef.current,
  }

  const tableColumns: TableColumn[] = table.getVisibleLeafColumns().map(column => {
    const meta = getMeta(column)
    return {
      width: meta.width ?? "minmax(0,1fr)",
      priority: meta.priority,
      align: meta.align,
      skeleton: meta.skeleton,
    }
  })
  const headers = table.getHeaderGroups().at(-1)?.headers ?? []
  const { rows } = table.getRowModel()
  const selectedRows = table.getSelectedRowModel().rows.map(row => row.original)

  const paged = pagination?.type === "pages" ? pagination : undefined
  const infinite = pagination?.type === "infinite" ? pagination : undefined
  const perPage = state.perPage ?? DEFAULT_PER_PAGE
  const total = paged?.total
  const requestedPage = state.page ?? 1
  const pageCount = total === undefined ? Infinity : getPageCount(total, perPage)
  const page = clampPage(requestedPage, pageCount)

  // Wait for the total before clamping stale page numbers.
  const pastEnd = total !== undefined && !loading && requestedPage !== page
  useEffect(() => {
    if (pastEnd) onStateChange({ ...state, page }, { replace: true })
    // Only correct the URL once per out-of-range page while the app catches up.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [pastEnd, page])

  function onPageChange(next: number) {
    setState({ page: next })
    const element = tableRef.current
    if (element && element.getBoundingClientRect().top < 0) {
      element.scrollIntoView({ block: "start" })
    }
  }

  const pickable = table.getAllLeafColumns().filter(isPickable)
  const columnPicker = pickable.length > 0 && (
    <Menu>
      <MenuTrigger render={<Button variant="secondary" suffix={<ChevronDownIcon />} />}>
        {labels.columns}
      </MenuTrigger>
      <MenuContent label={labels.columns} align="end">
        {pickable.map(column => (
          <MenuCheckboxItem
            key={column.id}
            checked={column.getIsVisible()}
            closeOnClick={false}
            onCheckedChange={checked => column.toggleVisibility(checked)}
          >
            {formatColumnLabel(column)}
          </MenuCheckboxItem>
        ))}
      </MenuContent>
    </Menu>
  )

  const firstLoad = loading && rows.length === 0
  const dimmed = loading && rows.length > 0
  const loadingMore = infinite?.isLoadingMore === true && rows.length > 0

  const footer =
    paged && total !== undefined ? (
      <Pagination
        page={page}
        pageCount={pageCount}
        total={total}
        perPage={perPage}
        perPageOptions={paged.perPageOptions}
        loading={loading}
        format={format}
        labels={labels.pagination}
        onPageChange={onPageChange}
        onPerPageChange={next => setState({ perPage: next })}
      />
    ) : infinite && rows.length > 0 ? (
      <PaginationInfinite
        count={infinite.count ?? labels.rowCount(format(rows.length))}
        hasMore={infinite.hasMore}
        loading={infinite.isLoadingMore}
        enabled={infinite.enabled}
        loadingLabel={labels.loadingMore}
        endLabel={labels.endOfList}
        onLoadMore={infinite.onLoadMore}
      />
    ) : undefined

  const tableElement = (
    <SelectionContext value={selection}>
      <Table
        ref={tableRef}
        aria-label={ariaLabel}
        aria-busy={loading || loadingMore || undefined}
        columns={tableColumns}
        variant={variant}
        layout={layout}
        footer={footer}
        className={className}
        containerClassName={containerClassName}
      >
        <TableHeader>
          {headers.map(header => (
            <DataTableHead
              key={header.id}
              header={header}
              canSort={onStateChangeProp !== undefined}
            />
          ))}
        </TableHeader>
        <TableBody className={cn("transition-opacity", dimmed && "opacity-50")}>
          {firstLoad
            ? Array.from({ length: skeletonRows }, (_, index) => (
                <TableSkeletonRow key={index} size={size} index={index} />
              ))
            : rows.length === 0
              ? message
              : rows.map(row => (
                  <DataTableRow
                    key={row.id}
                    row={row}
                    label={getRowLabel?.(row.original) ?? row.id}
                    size={size}
                    inactive={isRowInactive?.(row.original)}
                    href={getRowHref?.(row.original)}
                    render={renderRowLink}
                  />
                ))}
          {loadingMore &&
            Array.from({ length: MORE_ROWS }, (_, index) => (
              <TableSkeletonRow key={index} size={size} index={rows.length + index} />
            ))}
        </TableBody>
      </Table>
    </SelectionContext>
  )

  const bar = bulkActions && (
    <BulkActionBar
      count={selectedRows.length}
      label={labels.selected(format(selectedRows.length))}
      aria-label={labels.selection}
      clearLabel={labels.clearSelection}
      onClear={clearSelection}
    >
      {bulkActions(selectedRows, clearSelection)}
    </BulkActionBar>
  )

  if (!toolbar) {
    return (
      <>
        {tableElement}
        {bar}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {toolbar({ state, setState, columnPicker })}
      {tableElement}
      {bar}
    </div>
  )
}
