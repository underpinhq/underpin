import { clamp } from "@underpin/utils"
import type { ComponentProps, CSSProperties, ReactNode } from "react"
import { ArrowUpRightIcon } from "../../lib/icons"
import { cn } from "../../lib/variants"
import { FormattedNumber, type NumberFormat } from "../primitives/formatted-number"
import { Skeleton } from "../primitives/skeleton"

function BarListRoot({ className, ...props }: ComponentProps<"table">) {
  return (
    // Cancel the table’s outer row gaps and cell padding so the text aligns with the card.
    <div className={cn("@container -mx-2 -my-1", className)}>
      <table className="w-full border-separate border-spacing-y-1" {...props} />
    </div>
  )
}

// Anchor bars to cells because Safari ignores positioned table rows (WebKit 240961).
const labelCellClasses = "relative w-full max-w-0 pl-2"

/** Spans the table from the label cell using the wrapper’s width (`100cqw`). */
export const rowSpanClasses = "absolute inset-y-0 left-0 w-[100cqw]"

const figureGutter = "pl-4"

// Position figures above the bar that extends from the label cell.
const figureCellClasses = cn(
  figureGutter,
  "relative min-w-16 text-right whitespace-nowrap tabular-nums",
)

const lastCellClasses = "pr-2"

export type BarListRowProps = Omit<ComponentProps<"tr">, "children"> & {
  /** Long text truncates. */
  label: ReactNode
  /** Provide the link’s accessible name if `label` is an element. */
  name?: string
  /** Appears before the label in a 16px square. */
  icon?: ReactNode
  value: number
  /** Use the largest value in the list. Each bar spans `value / max` of its row. */
  max: number
  /** Overrides `value / max` with a fraction from 0 to 1. */
  share?: number
  format?: NumberFormat
  /** Adds a column immediately after the label. */
  secondaryValue?: number | string
  secondaryFormat?: NumberFormat
  secondaryClassName?: string
  /** Adds columns between the secondary figure and the main value. */
  extras?: { value: ReactNode; className?: string }[]
  /** Adds a link beside the label that opens in a new tab. */
  href?: string
  /** Use `rowSpanClasses` and a z-index of 1–9 so the link stays clickable. */
  overlay?: ReactNode
}

function BarListRow({
  label,
  name,
  icon,
  value,
  max,
  share: shareOverride,
  format,
  secondaryValue,
  secondaryFormat,
  secondaryClassName,
  extras,
  href,
  overlay,
  className,
  style,
  ...props
}: BarListRowProps) {
  // A filtered maximum can be smaller than a row value.
  const share = clamp(shareOverride ?? (max > 0 ? value / max : 0), 0, 1)

  return (
    <tr
      className={cn("group/bar h-7.5 text-start text-sm", className)}
      style={
        {
          "--bar-share": share,
          "--bar-min": share > 0 ? "0.375rem" : "0px",
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      <td className={labelCellClasses}>
        {/* Animating the clip avoids recalculating the table layout on every frame. */}
        <div
          aria-hidden
          data-bar
          className="absolute inset-y-0 left-0 w-[100cqw] bg-fill-subtle transition-[clip-path] duration-250 ease-out-expo [clip-path:inset(0_calc(100%-max(var(--bar-share)*100%,var(--bar-min)))_0_0_round_var(--radius-md))]"
        />

        <div className="relative flex items-center gap-2">
          {icon && <span className="flex size-4 shrink-0 items-center justify-center">{icon}</span>}
          <span
            title={name ?? (typeof label === "string" ? label : undefined)}
            className="min-w-0 truncate"
          >
            {label}
          </span>

          {href && (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              data-row-link
              aria-label={`Open ${name ?? (typeof label === "string" ? label : "this row")} in a new tab`}
              // Keep the link outside the truncated label and above the row action.
              className="relative z-10 -ml-[3px] flex size-5 shrink-0 items-center justify-center rounded-sm text-ink-muted hover:text-ink pointer-coarse:-mx-1 pointer-coarse:size-7"
            >
              <ArrowUpRightIcon className="size-3.5" />
            </a>
          )}
        </div>

        {overlay}
      </td>

      {secondaryValue !== undefined && (
        <td className={cn(figureCellClasses, "text-ink-muted", secondaryClassName)}>
          <FormattedNumber value={secondaryValue} format={secondaryFormat} />
        </td>
      )}

      {extras?.map((extra, index) => (
        <td key={index} className={cn(figureCellClasses, "text-ink-muted", extra.className)}>
          {extra.value}
        </td>
      ))}

      <td className={cn(figureCellClasses, lastCellClasses, "font-medium text-ink-muted")}>
        <FormattedNumber value={value} format={format} />
      </td>
    </tr>
  )
}

export type BarListBodyProps = ComponentProps<"tbody">

function BarListBody(props: BarListBodyProps) {
  return <tbody {...props} />
}

export type BarListHeaderProps = Omit<ComponentProps<"thead">, "children"> & {
  /** List headings in the same order as the row’s `extras`. */
  extras?: { label: ReactNode; className?: string }[]
  /** Omit when the rows have no `secondaryValue`. */
  secondary?: ReactNode
  value: ReactNode
  /** Pins headings to the nearest scroll container. Keep its top padding at zero. */
  sticky?: boolean
}

/** Keep headings in place when swapping `BarList.Body` for `BarList.Skeleton`. */
function BarListHeader({
  extras,
  secondary,
  value,
  sticky,
  className,
  ...props
}: BarListHeaderProps) {
  // Give sticky cells their own background and keep them above the row links.
  const stickyClasses = sticky && "sticky top-0 z-20 bg-surface"
  const cellClasses = cn(
    figureGutter,
    "pb-2 text-right font-normal whitespace-nowrap",
    stickyClasses,
  )

  return (
    <thead className={cn("text-ink-muted text-xs", className)} {...props}>
      <tr>
        {/* Keep this cell visible to screen readers so each heading matches its column. */}
        {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
        <td className={cn(labelCellClasses, stickyClasses)} />
        {secondary !== undefined && <th className={cellClasses}>{secondary}</th>}
        {extras?.map((extra, index) => (
          <th key={index} className={cn(cellClasses, extra.className)}>
            {extra.label}
          </th>
        ))}
        <th className={cn(cellClasses, lastCellClasses)}>{value}</th>
      </tr>
    </thead>
  )
}

const skeletonShares = ["70cqw", "55cqw", "45cqw", "35cqw", "30cqw"] as const

export type BarListSkeletonProps = ComponentProps<"tbody"> & {
  /** Match the expected row count. Defaults to 5. */
  rows?: number
  /** Include the label column. Defaults to 2. */
  columns?: number
}

/** Reserves the same row height as `BarList.Row` while data loads. */
function BarListSkeleton({ rows = 5, columns = 2, className, ...props }: BarListSkeletonProps) {
  return (
    <tbody aria-hidden className={className} {...props}>
      {Array.from({ length: rows }, (_, index) => (
        <tr key={index} className="h-7.5">
          <td className={labelCellClasses}>
            <Skeleton
              className="absolute inset-y-0 left-0"
              style={{ width: skeletonShares[index % skeletonShares.length] }}
            />
          </td>
          {/* Unpadded cells collapse when their column headings are hidden. */}
          {Array.from({ length: Math.max(columns - 2, 0) }, (_, column) => (
            <td key={column} aria-hidden />
          ))}
          {columns > 1 && (
            <td className={cn(figureCellClasses, lastCellClasses)}>
              <Skeleton className="ml-auto h-3.5 w-8" />
            </td>
          )}
        </tr>
      ))}
    </tbody>
  )
}

/** Compares ranked values with a bar showing each row’s share of the largest value. */
const BarList = Object.assign(BarListRoot, {
  Row: BarListRow,
  Body: BarListBody,
  Header: BarListHeader,
  Skeleton: BarListSkeleton,
})

export { BarList }
