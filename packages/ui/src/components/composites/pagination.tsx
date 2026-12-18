"use client"

import { type ComponentProps, type ReactNode, useId, useState } from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "../../lib/icons"
import { useLoadMore } from "../../lib/load-more"
import { cn } from "../../lib/variants"
import { Button } from "../primitives/button"
import { ButtonGroup } from "../primitives/button-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../primitives/select"

function getPageRange(page: number, perPage: number, total: number) {
  if (total === 0) return { from: 0, to: 0 }
  const to = Math.min(page * perPage, total)
  // Clamp stale pages after deletions so the range never starts past the total.
  return { from: Math.min((page - 1) * perPage + 1, to), to }
}

const BAND_CLASSES =
  "flex h-12 shrink-0 items-center justify-between gap-4 border-t border-edge-subtle pe-3 ps-4 md:ps-5 text-ink-muted text-xs tabular-nums"

const FIGURE_CLASSES = "text-ink"

export interface PaginationRange {
  from: ReactNode
  to: ReactNode
  total: ReactNode
}

export interface PaginationPage {
  page: ReactNode
  pageCount: ReactNode
}

/** Override the English labels. Each formatter receives the numbers ready to display. */
export interface PaginationLabels {
  /** Full range, such as "Showing 26–50 of 1,204". */
  range: (range: PaginationRange) => ReactNode
  /** Compact range on small screens. */
  rangeShort: (range: PaginationRange) => ReactNode
  /** "Page 2 of 49". */
  pageOf: (page: PaginationPage) => ReactNode
  perPage: string
  firstPage: string
  previousPage: string
  nextPage: string
  lastPage: string
}

const PAGINATION_LABELS: PaginationLabels = {
  range: ({ from, to, total }) => (
    <>
      Showing {from}–{to} of {total}
    </>
  ),
  rangeShort: ({ from, to, total }) => (
    <>
      {from}–{to} of {total}
    </>
  ),
  pageOf: ({ page, pageCount }) => (
    <>
      Page {page} of {pageCount}
    </>
  ),
  perPage: "Per page",
  firstPage: "First page",
  previousPage: "Previous page",
  nextPage: "Next page",
  lastPage: "Last page",
}

interface PaginationProps extends Omit<ComponentProps<"div">, "children"> {
  page: number
  pageCount: number
  total: number
  perPage: number
  onPageChange: (page: number) => void
  /** Omit to hide the page size selector. */
  perPageOptions?: readonly number[]
  onPerPageChange?: (perPage: number) => void
  /** Disables all controls while a page loads. */
  loading?: boolean
  format?: (value: number) => string
  /** Labels default to English. */
  labels?: Partial<PaginationLabels>
}

/**
 * Shows the visible row range and controls for changing pages. Empty tables hide the footer and
 * single pages hide navigation.
 */
export function Pagination({
  page,
  pageCount,
  total,
  perPage,
  onPageChange,
  perPageOptions,
  onPerPageChange,
  loading = false,
  format = String,
  labels: labelsProp,
  className,
  ...props
}: PaginationProps) {
  const perPageLabelId = useId()
  const labels = { ...PAGINATION_LABELS, ...labelsProp }
  if (total === 0) return null

  const { from, to } = getPageRange(page, perPage, total)
  const range = {
    from: <span className={FIGURE_CLASSES}>{format(from)}</span>,
    to: <span className={FIGURE_CLASSES}>{format(to)}</span>,
    total: <span className={FIGURE_CLASSES}>{format(total)}</span>,
  }
  const first = page <= 1
  const last = page >= pageCount
  const hasPages = pageCount > 1
  // Keep the selector when a smaller page size would split the rows.
  const perPageSelect =
    perPageOptions?.length && onPerPageChange && total > Math.min(...perPageOptions)
      ? { options: perPageOptions, onChange: onPerPageChange }
      : undefined

  return (
    <div aria-busy={loading || undefined} className={cn(BAND_CLASSES, className)} {...props}>
      <p className="truncate">
        <span className="max-sm:hidden">{labels.range(range)}</span>
        <span className="sm:hidden">{labels.rangeShort(range)}</span>
      </p>

      {(hasPages || perPageSelect) && (
        <div className="flex items-center gap-4">
          {perPageSelect && (
            <div className="flex items-center gap-2 max-sm:hidden">
              <span id={perPageLabelId}>{labels.perPage}</span>
              <Select
                value={perPage}
                disabled={loading}
                onValueChange={value => {
                  if (value !== null) perPageSelect.onChange(value)
                }}
              >
                <SelectTrigger size="sm" aria-labelledby={perPageLabelId} className="w-18">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {perPageSelect.options.map(option => (
                    <SelectItem key={option} value={option}>
                      {format(option)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {hasPages && (
            <>
              <p className="whitespace-nowrap">
                {labels.pageOf({
                  page: <span className={FIGURE_CLASSES}>{format(page)}</span>,
                  pageCount: <span className={FIGURE_CLASSES}>{format(pageCount)}</span>,
                })}
              </p>

              <ButtonGroup>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={labels.firstPage}
                  prefix={<ChevronsLeftIcon />}
                  disabled={loading || first}
                  className="max-sm:hidden"
                  onClick={() => onPageChange(1)}
                />
                {/* The middle buttons need outer corners when the first and last buttons are hidden. */}
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={labels.previousPage}
                  prefix={<ChevronLeftIcon />}
                  disabled={loading || first}
                  className="max-sm:rounded-s-md! max-sm:border-s!"
                  onClick={() => onPageChange(page - 1)}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={labels.nextPage}
                  prefix={<ChevronRightIcon />}
                  disabled={loading || last}
                  className="max-sm:rounded-e-md!"
                  onClick={() => onPageChange(page + 1)}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={labels.lastPage}
                  prefix={<ChevronsRightIcon />}
                  disabled={loading || last}
                  className="max-sm:hidden"
                  onClick={() => onPageChange(pageCount)}
                />
              </ButtonGroup>
            </>
          )}
        </div>
      )}
    </div>
  )
}

interface PaginationInfiniteProps extends Omit<ComponentProps<"div">, "children"> {
  count: ReactNode
  hasMore: boolean
  loading: boolean
  onLoadMore: () => void
  /** Set to `false` after a failed request to prevent automatic retries. */
  enabled?: boolean
  /** How far below the viewport the next page starts loading, in pixels. */
  ahead?: number
  loadingLabel?: ReactNode
  endLabel?: ReactNode
}

/**
 * Loads the next page as the footer approaches the viewport. Keep `onLoadMore` stable between
 * renders.
 */
export function PaginationInfinite({
  count,
  hasMore,
  loading,
  onLoadMore,
  enabled = true,
  ahead,
  loadingLabel = "Loading more…",
  endLabel = "End of list",
  className,
  ...props
}: PaginationInfiniteProps) {
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null)

  useLoadMore(sentinel, { enabled: enabled && hasMore && !loading, onLoad: onLoadMore, ahead })

  return (
    <div
      ref={setSentinel}
      aria-busy={loading || undefined}
      className={cn(BAND_CLASSES, className)}
      {...props}
    >
      <p className="truncate">{count}</p>
      <output className="whitespace-nowrap">
        {loading ? loadingLabel : hasMore ? null : endLabel}
      </output>
    </div>
  )
}
