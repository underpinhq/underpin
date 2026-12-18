"use client"

import type { CSSProperties, ReactNode } from "react"
import { tooltipRuleClasses } from "../../lib/classes"
import { cn } from "../../lib/variants"
import { type TooltipFigure, TooltipFigures, TooltipPanel } from "./tooltip"

/** Use `outline` for a comparison period. */
export type ChartIndicator = "dot" | "outline"

/** Provide one item per series with its value already formatted. */
export interface ChartTooltipItem {
  key: string
  label: ReactNode
  value: ReactNode
  color: string
  indicator?: ChartIndicator
}

interface ChartTooltipContentProps {
  title?: ReactNode
  items: ChartTooltipItem[]
  /** Additional figures for the same point that have no series of their own. */
  details?: TooltipFigure[]
  /** Notes below the figures. */
  footer?: ReactNode
  className?: string
}

/** Shows a chart point’s values in the order you supply them. */
function ChartTooltipContent({
  title,
  items,
  details,
  footer,
  className,
}: ChartTooltipContentProps) {
  if (!items.length) return null

  return (
    // Override TanStack Charts’ `overflow-wrap: anywhere` to avoid mid-word breaks.
    <TooltipPanel variant="rich" className={cn("wrap-break-word", className)}>
      <TooltipFigures
        title={title}
        figures={items.map(item => ({
          label: (
            <span className="flex items-center gap-1.5">
              <span
                className={cn(
                  "size-2.5 shrink-0 rounded-[2px]",
                  item.indicator === "outline"
                    ? "border border-(--color-bg) border-dashed"
                    : "bg-(--color-bg)",
                )}
                style={{ "--color-bg": item.color } as CSSProperties}
              />
              <span className="min-w-0 wrap-anywhere">{item.label}</span>
            </span>
          ),
          value: item.value,
        }))}
      />

      {!!details?.length && (
        <div className={cn("mt-2 border-t pt-0.5", tooltipRuleClasses)}>
          <TooltipFigures figures={details} />
        </div>
      )}

      {/* Hide the divider when a footer component renders nothing. */}
      {footer && (
        <div className={cn("mt-2 border-t pt-2 empty:hidden", tooltipRuleClasses)}>{footer}</div>
      )}
    </TooltipPanel>
  )
}

export { ChartTooltipContent }
