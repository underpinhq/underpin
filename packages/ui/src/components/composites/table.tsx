"use client"

import { useRender } from "@base-ui/react/use-render"
import {
  Children,
  type ComponentProps,
  createContext,
  type CSSProperties,
  type ReactNode,
  use,
} from "react"
import {
  AlertIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  FilterIcon,
  RefreshIcon,
} from "../../lib/icons"
import { cn, variants, type VariantProps } from "../../lib/variants"
import { Button } from "../primitives/button"
import { Checkbox } from "../primitives/checkbox"
import { EmptyState } from "../primitives/empty-state"
import { ActionsMenu } from "../primitives/menu"
import { Skeleton } from "../primitives/skeleton"
import { Sparkline } from "../primitives/sparkline"
import { CopyButton } from "./copy-button"

// Explicit roles preserve table semantics in browsers that drop them with `display: grid`.
/* oxlint-disable jsx-a11y/no-redundant-roles */

/**
 * Columns hide below 672px for `medium`, 896px for `low` and 1152px for `lowest`. Omit to keep the
 * column visible at every width.
 */
export type TableColumnPriority = "medium" | "low" | "lowest"

export interface TableColumn {
  /** Use a grid track width such as `minmax(0,1fr)` or `6rem`. */
  width: string
  priority?: TableColumnPriority
  /** Aligns the loading placeholder. */
  align?: "start" | "end"
  /** Set to `false` for checkboxes and actions. */
  skeleton?: boolean
}

type TableLayout = "table" | "list"

interface TableContextValue {
  layout: TableLayout
  columns: TableColumn[]
}

const TableContext = createContext<TableContextValue>({ layout: "table", columns: [] })

interface TableColumnScopeValue {
  align?: "start" | "end"
  priority?: TableColumnPriority
}

const TableColumnScopeContext = createContext<TableColumnScopeValue>({})

/** Keep these breakpoints in sync with the grid tracks so headers and cells hide together. */
export const tableColumnPriorityClasses: Record<TableColumnPriority, string> = {
  medium: "@max-2xl:hidden",
  low: "@max-4xl:hidden",
  lowest: "@max-6xl:hidden",
}

function formatColumnTemplate(columns: TableColumn[], hidden: TableColumnPriority[]) {
  return columns
    .filter(column => !column.priority || !hidden.includes(column.priority))
    .map(column => column.width)
    .join(" ")
}

const ROW_GRID_CLASSES = "col-span-full grid grid-cols-subgrid"

const tableVariants = variants({
  slots: {
    container: "@container relative",
    table: [
      "grid w-full text-control text-ink",
      "[--table-start:--spacing(4)] md:[--table-start:--spacing(5)]",
      "grid-cols-(--table-columns) @2xl:grid-cols-(--table-columns-md) @4xl:grid-cols-(--table-columns-lg) @6xl:grid-cols-(--table-columns-xl)",
      "has-[>[data-sticky]]:[--table-header-height:--spacing(10)]",
    ],
  },

  variants: {
    variant: {
      card: { container: "overflow-clip rounded-lg border bg-surface shadow-resting" },
      flush: {},
    },
  },

  defaultVariants: {
    variant: "card",
  },
})

const tableRowVariants = variants({
  base: [
    ROW_GRID_CLASSES,
    "group/row relative items-center border-t border-edge-subtle",
    "has-[[data-row-link]]:hover:bg-canvas has-[[data-row-link]:focus-visible]:bg-canvas",
    "data-selected:bg-fill-subtle data-selected:hover:bg-fill-subtle",
    // Keep the row link above the stacking contexts created by faded siblings.
    "*:has-[[data-row-link]]:z-1",
    // Fade only the content in interactive cells so their controls stay above the row link.
    "data-inactive:*:not-data-[slot=actions]:not-data-[slot=checkbox]:not-data-[slot=mono]:opacity-50",
  ],

  variants: {
    size: {
      compact: "h-8 min-h-[var(--compact-row-min,0px)]",
      default: "h-11",
      identity: "h-13",
    },
  },

  defaultVariants: {
    size: "default",
  },
})

const tableCellVariants = variants({
  base: [
    "flex min-w-0 items-center gap-2 px-2 first:ps-(--table-start) last:pe-5",
    // Hidden columns still count as siblings. Apply the insets to the outermost visible cells.
    "@max-6xl:[&:nth-child(1_of_:not([data-priority=lowest]))]:ps-(--table-start)",
    "@max-4xl:[&:nth-child(1_of_:not([data-priority=low]):not([data-priority=lowest]))]:ps-(--table-start)",
    "@max-2xl:[&:nth-child(1_of_:not([data-priority]))]:ps-(--table-start)",
    "@max-6xl:[&:not(:has(~:not([data-priority=lowest])))]:pe-5",
    "@max-4xl:[&:not(:has(~:not([data-priority=low]):not([data-priority=lowest])))]:pe-5",
    "@max-2xl:[&:not(:has(~:not([data-priority])))]:pe-5",
  ],

  variants: {
    align: {
      start: "justify-start text-left",
      end: "justify-end text-right",
    },
    priority: tableColumnPriorityClasses,
  },

  defaultVariants: {
    align: "start",
  },
})

type TableCellVariantProps = VariantProps<typeof tableCellVariants>

const SKELETON_NAME_WIDTHS = ["w-36", "w-28", "w-40", "w-32", "w-24"]

const MESSAGE_ICONS = {
  filtered: <FilterIcon />,
  error: <AlertIcon />,
}

export interface TableProps
  extends Omit<ComponentProps<"table">, "children">, VariantProps<typeof tableVariants> {
  /** Pass columns in the same order as the header and cells. */
  columns: TableColumn[]
  /** Use `list` for records without a header. Screen readers announce each row as a list item. */
  layout?: TableLayout
  footer?: ReactNode
  /** Applies to the wrapper around the table. */
  containerClassName?: string
  children?: ReactNode
}

/**
 * Displays records in columns that can hide as the table narrows. Set `--table-sticky-top` to keep
 * sticky headings below a fixed toolbar.
 */
export function Table({
  columns,
  layout = "table",
  variant,
  footer,
  className,
  containerClassName,
  style,
  children,
  ...props
}: TableProps) {
  const styles = tableVariants({ variant })
  const template = {
    "--table-columns": formatColumnTemplate(columns, ["medium", "low", "lowest"]),
    "--table-columns-md": formatColumnTemplate(columns, ["low", "lowest"]),
    "--table-columns-lg": formatColumnTemplate(columns, ["lowest"]),
    "--table-columns-xl": formatColumnTemplate(columns, []),
    ...style,
  } as CSSProperties
  const Root = layout === "list" ? "div" : "table"

  return (
    <TableContext value={{ layout, columns }}>
      <div className={styles.container({ className: containerClassName })}>
        <Root
          role={layout === "list" ? "list" : "table"}
          className={styles.table({ className })}
          style={template}
          {...props}
        >
          {children}
        </Root>
        {footer}
      </div>
    </TableContext>
  )
}

interface TableHeaderProps extends ComponentProps<"thead"> {
  sticky?: boolean
}

/** Holds the column headings. List layouts omit the header. */
export function TableHeader({ sticky, className, children, ...props }: TableHeaderProps) {
  if (use(TableContext).layout === "list") return null

  return (
    <thead
      role="rowgroup"
      data-sticky={sticky ? "" : undefined}
      className={cn(
        ROW_GRID_CLASSES,
        "border-b bg-surface",
        sticky && "sticky top-(--table-sticky-top,0px) z-20",
        className,
      )}
      {...props}
    >
      {/* Grid layout needs an explicit row role to preserve table semantics. */}
      {/* oxlint-disable-next-line jsx-a11y/no-interactive-element-to-noninteractive-role */}
      <tr role="row" className={cn(ROW_GRID_CLASSES, "h-10 items-center")}>
        {children}
      </tr>
    </thead>
  )
}

/** Groups rows. Use a separate body for each group with its own heading. */
export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
  const { layout } = use(TableContext)
  const Body = layout === "list" ? "div" : "tbody"

  return (
    <Body
      role={layout === "list" ? "presentation" : "rowgroup"}
      className={cn(ROW_GRID_CLASSES, "[&:first-of-type>:first-child]:border-t-0", className)}
      {...props}
    />
  )
}

export interface TableRowProps extends ComponentProps<"tr">, VariantProps<typeof tableRowVariants> {
  selected?: boolean
  /** Dims the record and keeps its menu available. */
  inactive?: boolean
}

/** Shows one record. Include a `TableRowLink` to make the entire row clickable. */
export function TableRow({ size, selected, inactive, className, ...props }: TableRowProps) {
  const { layout } = use(TableContext)
  const Row = layout === "list" ? "div" : "tr"

  return (
    <Row
      role={layout === "list" ? "listitem" : "row"}
      data-selected={selected ? "" : undefined}
      data-inactive={inactive ? "" : undefined}
      className={tableRowVariants({ size, className })}
      {...props}
    />
  )
}

export interface TableHeadProps extends Omit<ComponentProps<"th">, "align">, TableCellVariantProps {
  /** Use `none` for a sortable column that is currently unsorted. */
  sort?: "ascending" | "descending" | "none"
  onSort?: () => void
}

/** Labels a column and shows the current sort order. Pass `onSort` to make the heading a button. */
export function TableHead({
  align,
  priority,
  sort,
  onSort,
  className,
  children,
  ...props
}: TableHeadProps) {
  const sorted = sort === "ascending" || sort === "descending"
  const Arrow = sorted ? (sort === "ascending" ? ArrowUpIcon : ArrowDownIcon) : ChevronsUpDownIcon

  return (
    <th
      role="columnheader"
      scope="col"
      data-priority={priority}
      aria-sort={sort}
      className={tableCellVariants({
        align,
        priority,
        className: cn("gap-1 font-medium text-control text-ink", className),
      })}
      {...props}
    >
      {onSort ? (
        <button
          type="button"
          className="group/sort inline-flex h-9 min-w-0 cursor-pointer items-center gap-1 rounded-xs hover:text-ink-secondary"
          onClick={onSort}
        >
          <span className="truncate">{children}</span>
          <Arrow
            className={cn(
              "size-3 shrink-0",
              !sorted &&
                "text-ink-muted opacity-0 group-hover/sort:opacity-100 group-focus/sort:opacity-100",
            )}
          />
        </button>
      ) : (
        children
      )}
    </th>
  )
}

export interface TableCellProps extends Omit<ComponentProps<"td">, "align">, TableCellVariantProps {
  /** Stays visible when the value truncates. */
  extras?: ReactNode
}

interface TableCellValueProps {
  value: ReactNode
  extras?: ReactNode
}

function TableCellValue({ value, extras }: TableCellValueProps) {
  if (!extras) return value

  return (
    <span className="flex min-w-0 items-center gap-1">
      {value}
      <span className="flex shrink-0 items-center gap-1">{extras}</span>
    </span>
  )
}

/** Truncates text on one line. Match `align` and `priority` to the column heading. */
export function TableCell({
  align,
  priority,
  extras,
  className,
  children,
  ...props
}: TableCellProps) {
  const { layout } = use(TableContext)
  const scope = use(TableColumnScopeContext)
  const columnPriority = priority ?? scope.priority
  const Cell = layout === "list" ? "div" : "td"
  const text = typeof children === "string" || typeof children === "number"

  return (
    <Cell
      role={layout === "list" ? undefined : "cell"}
      data-priority={columnPriority}
      className={tableCellVariants({
        align: align ?? scope.align,
        priority: columnPriority,
        className,
      })}
      {...props}
    >
      <TableCellValue
        value={text ? <span className="truncate">{children}</span> : children}
        extras={extras}
      />
    </Cell>
  )
}

interface TableColumnScopeProps extends TableColumnScopeValue {
  children?: ReactNode
}

/** Supplies default alignment and priority to nested cells. Explicit cell props take precedence. */
export function TableColumnScope({ align, priority, children }: TableColumnScopeProps) {
  return <TableColumnScopeContext value={{ align, priority }}>{children}</TableColumnScopeContext>
}

/** Extends a link across the row. Keep custom controls above the link with `relative z-10`. */
export function TableRowLink({ render, className, ...props }: useRender.ComponentProps<"a">) {
  return useRender({
    render,
    defaultTagName: "a",
    props: {
      "data-row-link": "",
      className: cn(
        "truncate outline-none after:absolute after:inset-0",
        "focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus",
        className,
      ),
      ...props,
    },
  })
}

interface TableIdentityCellProps extends Omit<TableCellProps, "title"> {
  /** Pass a 28px icon or avatar. */
  leading?: ReactNode
  title: ReactNode
  detail?: ReactNode
  extras?: ReactNode
}

/** Pairs a record name with an optional icon and a second line of detail. */
export function TableIdentityCell({
  leading,
  title,
  detail,
  extras,
  className,
  ...props
}: TableIdentityCellProps) {
  return (
    <TableCell className={cn("gap-3", className)} {...props}>
      {leading && <span className="flex shrink-0">{leading}</span>}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 truncate font-medium">{title}</span>
          {extras && <span className="flex shrink-0 items-center gap-1.5">{extras}</span>}
        </span>
        {detail && <span className="truncate text-ink-muted text-xs">{detail}</span>}
      </span>
    </TableCell>
  )
}

/** Aligns formatted numbers and amounts at the end of the cell. */
export function TableNumberCell({ align, className, ...props }: TableCellProps) {
  const scope = use(TableColumnScopeContext)

  return (
    <TableCell
      align={align ?? scope.align ?? "end"}
      className={cn("tabular-nums", className)}
      {...props}
    />
  )
}

/** Use `RelativeTime` to show the exact date in a tooltip. */
export function TableDateCell({ className, ...props }: TableCellProps) {
  return <TableCell className={cn("text-ink-muted tabular-nums", className)} {...props} />
}

/** Shows one status badge. */
export function TableBadgeCell(props: TableCellProps) {
  return <TableCell {...props} />
}

interface TableTagsCellProps extends Omit<TableCellProps, "children"> {
  tags: ReactNode[]
  max?: number
}

/** Shows two tags by default and counts the rest. */
export function TableTagsCell({ tags, max = 2, className, ...props }: TableTagsCellProps) {
  const rest = tags.length - max

  return (
    <TableCell className={cn("gap-1", className)} {...props}>
      {Children.toArray(tags.slice(0, max))}
      {rest > 0 && <span className="shrink-0 text-ink-muted text-xs tabular-nums">+{rest}</span>}
    </TableCell>
  )
}

interface TableSparklineCellProps extends Omit<TableCellProps, "children"> {
  data: number[]
}

/** Shows a trend across the width of the cell. */
export function TableSparklineCell({ data, ...props }: TableSparklineCellProps) {
  return (
    <TableCell {...props}>
      <Sparkline data={data} className="h-8 w-full" />
    </TableCell>
  )
}

const METER_TONES = {
  neutral: { bar: "bg-ink", ring: "stroke-ink" },
  brand: { bar: "bg-brand", ring: "stroke-brand" },
  warning: { bar: "bg-warning", ring: "stroke-warning" },
  danger: { bar: "bg-danger", ring: "stroke-danger" },
}

const RING_RADIUS = 6
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

interface TableMeterCellProps extends Omit<TableCellProps, "children"> {
  value: number
  max: number
  /** Formatted usage, such as “8,240 of 10,000”. */
  label?: ReactNode
  /** Overrides the default warning when usage exceeds 90%. */
  tone?: keyof typeof METER_TONES
  /** Use `ring` in narrow columns. Defaults to `bar`. */
  layout?: "bar" | "ring"
}

/** Compares current usage with a limit. */
export function TableMeterCell({
  value,
  max,
  label,
  tone,
  layout = "bar",
  className,
  ...props
}: TableMeterCellProps) {
  const share = max > 0 ? Math.min(value / max, 1) : 0
  const tones = METER_TONES[tone ?? (share > 0.9 ? "warning" : "neutral")]
  const ring = layout === "ring"

  return (
    <TableCell className={cn(ring ? "gap-1.5" : "gap-2", className)} {...props}>
      <span
        // A native `<meter>` draws its own bar, which the theme's tokens cannot reach.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={typeof label === "string" ? label : undefined}
        className={cn(
          "shrink-0",
          ring ? "flex size-3.5" : "h-1 w-12 overflow-hidden rounded-full bg-fill",
        )}
      >
        {ring ? (
          <svg aria-hidden viewBox="0 0 16 16" fill="none" className="size-full -rotate-90">
            <circle
              cx="8"
              cy="8"
              r={RING_RADIUS}
              strokeWidth="2.5"
              className="stroke-fill-strong"
            />
            {share > 0 && (
              <circle
                cx="8"
                cy="8"
                r={RING_RADIUS}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={`${share * RING_LENGTH} ${RING_LENGTH}`}
                className={tones.ring}
              />
            )}
          </svg>
        ) : (
          <span
            className={cn("block h-full rounded-full", tones.bar)}
            style={{ width: `${share * 100}%` }}
          />
        )}
      </span>
      {label && (
        <span className={cn("truncate tabular-nums", !ring && "text-ink-muted text-xs")}>
          {label}
        </span>
      )}
    </TableCell>
  )
}

interface TableCountryCellProps extends Omit<TableCellProps, "children"> {
  flag: ReactNode
  name: ReactNode
}

/** Pairs a country name with its flag. */
export function TableCountryCell({ flag, name, ...props }: TableCountryCellProps) {
  return (
    <TableCell {...props}>
      <span className="flex shrink-0">{flag}</span>
      <span className="truncate">{name}</span>
    </TableCell>
  )
}

interface TableMonoCellProps extends Omit<TableCellProps, "children"> {
  value: string
  copy?: boolean
}

/** Shows a key or identifier in monospace with an optional copy button. */
export function TableMonoCell({ value, copy, className, ...props }: TableMonoCellProps) {
  return (
    <TableCell data-slot="mono" className={cn("gap-1", className)} {...props}>
      <span className="truncate font-mono text-ink-secondary text-xs in-data-inactive:opacity-50">
        {value}
      </span>
      {copy && (
        <CopyButton
          value={value}
          variant="ghost"
          size="xs"
          className="relative z-10 in-data-inactive:opacity-50"
        />
      )}
    </TableCell>
  )
}

interface TablePersonCellProps extends Omit<TableCellProps, "children"> {
  avatar?: ReactNode
  name: ReactNode
}

/** Pairs a name with a 20px avatar. */
export function TablePersonCell({ avatar, name, extras, ...props }: TablePersonCellProps) {
  return (
    <TableCell {...props}>
      {avatar && <span className="flex shrink-0">{avatar}</span>}
      <TableCellValue value={<span className="truncate">{name}</span>} extras={extras} />
    </TableCell>
  )
}

/** Reveals row actions on hover or focus and keeps them visible on touch screens. */
export function TableActionsCell({ align, className, children, ...props }: TableCellProps) {
  const scope = use(TableColumnScopeContext)

  return (
    <TableCell
      data-slot="actions"
      align={align ?? scope.align ?? "end"}
      className={className}
      {...props}
    >
      <span
        className={cn(
          "relative z-10 flex",
          "opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 has-data-popup-open:opacity-100 pointer-coarse:opacity-100",
        )}
      >
        {children}
      </span>
    </TableCell>
  )
}

interface TableActionsMenuProps {
  /** Name the row in the menu label, for example “Actions for figma.com”. */
  label: string
  className?: string
  children: ReactNode
}

/** Opens the row menu inside a `TableActionsCell`. */
export function TableActionsMenu(props: TableActionsMenuProps) {
  return <ActionsMenu placement="row" {...props} />
}

interface TableCheckboxCellProps
  extends
    Omit<TableCellProps, "children" | "onChange">,
    Pick<
      ComponentProps<typeof Checkbox>,
      "checked" | "indeterminate" | "disabled" | "onCheckedChange"
    > {
  /** Name the selection target, for example “Select all” or “Select figma.com”. */
  label: string
  /** Ignored in list layouts. */
  header?: boolean
}

/** Selects a single row or, in the header, all rows on the page. */
export function TableCheckboxCell({
  label,
  header: headerProp,
  checked,
  indeterminate,
  disabled,
  onCheckedChange,
  className,
  ...props
}: TableCheckboxCellProps) {
  const { layout } = use(TableContext)
  const header = headerProp && layout === "table"
  const box = (
    <Checkbox
      aria-label={label}
      checked={checked}
      indeterminate={indeterminate}
      disabled={disabled}
      className="relative z-10 in-data-inactive:opacity-50"
      onCheckedChange={onCheckedChange}
    />
  )
  const classes = cn("pe-0 first:ps-4!", className)

  if (header) {
    const { align, priority, ...headProps } = props
    return (
      <th
        role="columnheader"
        scope="col"
        data-slot="checkbox"
        className={tableCellVariants({ align, priority, className: classes })}
        {...headProps}
      >
        {box}
      </th>
    )
  }

  return (
    <TableCell data-slot="checkbox" className={classes} {...props}>
      {box}
    </TableCell>
  )
}

interface TableGroupHeaderProps extends ComponentProps<"tr"> {}

/** Stays below the table header until the next group scrolls into view. */
export function TableGroupHeader({ className, children, ...props }: TableGroupHeaderProps) {
  const { layout } = use(TableContext)
  const list = layout === "list"
  const Row = list ? "div" : "tr"
  const Heading = list ? "div" : "th"

  return (
    <Row
      role={list ? "listitem" : "row"}
      className={cn(
        ROW_GRID_CLASSES,
        // Stack group headings above row controls and below the sticky header.
        "sticky top-[calc(var(--table-sticky-top,0px)+var(--table-header-height,0px))] z-15",
        "h-7 border-t border-edge-subtle bg-fill-subtle",
        className,
      )}
      {...props}
    >
      <Heading
        role={list ? "heading" : "rowheader"}
        aria-level={list ? 3 : undefined}
        scope={list ? undefined : "rowgroup"}
        className="col-span-full flex items-center px-4 md:px-5 text-left font-medium text-ink-secondary text-xs"
      >
        {children}
      </Heading>
    </Row>
  )
}

interface TableSkeletonRowProps extends VariantProps<typeof tableRowVariants> {
  /** Varies the placeholder width across rows. */
  index?: number
}

/** Matches the loading row to the table columns. Use the same `size` as the loaded rows. */
export function TableSkeletonRow({ size, index = 0 }: TableSkeletonRowProps) {
  const { columns } = use(TableContext)
  const nameWidth = SKELETON_NAME_WIDTHS[index % SKELETON_NAME_WIDTHS.length]
  const nameColumn = columns.findIndex(column => column.skeleton !== false)

  return (
    <TableRow size={size} aria-hidden>
      {columns.map((column, position) => (
        <TableCell
          // oxlint-disable-next-line react/no-array-index-key
          key={position}
          align={column.align}
          priority={column.priority}
          className="gap-2"
        >
          {column.skeleton === false ? null : position === nameColumn && size === "identity" ? (
            <>
              <Skeleton className="size-7 shrink-0 rounded-md" />
              <span className="flex flex-col gap-1.5">
                <Skeleton className={cn("h-3", nameWidth)} />
                <Skeleton className="h-2.5 w-24" />
              </span>
            </>
          ) : (
            <Skeleton className={cn("h-3", position === nameColumn ? nameWidth : "w-16")} />
          )}
        </TableCell>
      ))}
    </TableRow>
  )
}

interface TableMessageProps {
  /** Use `empty` before the first record exists and `filtered` when no records match. */
  kind: "empty" | "filtered" | "error"
  /** Supply an icon for `empty`. Other states have defaults. */
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
  /** Overrides the default retry button. */
  action?: ReactNode
  /** Adds a retry button to the error state. */
  onRetry?: () => void
  retryLabel?: ReactNode
}

/** Shows an empty state or error across all columns inside `TableBody`. */
export function TableMessage({
  kind,
  icon,
  title,
  description,
  action,
  onRetry,
  retryLabel = "Try again",
}: TableMessageProps) {
  const { layout } = use(TableContext)
  const list = layout === "list"
  const Row = list ? "div" : "tr"
  const Cell = list ? "div" : "td"
  const retry = kind === "error" && onRetry && (
    <Button variant="secondary" size="sm" prefix={<RefreshIcon />} onClick={onRetry}>
      {retryLabel}
    </Button>
  )

  return (
    <Row
      role={list ? "listitem" : "row"}
      data-kind={kind}
      className={cn(ROW_GRID_CLASSES, "border-t border-edge-subtle")}
    >
      <Cell role={list ? undefined : "cell"} className="col-span-full py-5">
        <EmptyState
          size="sm"
          role={kind === "error" ? "alert" : undefined}
          icon={icon ?? (kind === "empty" ? undefined : MESSAGE_ICONS[kind])}
          title={title}
          description={description}
          action={action ?? retry}
        />
      </Cell>
    </Row>
  )
}
