"use client"

import { type ComponentProps, type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { CancelIcon, MoreIcon } from "../../lib/icons"
import { cn } from "../../lib/variants"
import { Button } from "../primitives/button"
import { Popover, PopoverContent, PopoverTrigger } from "../primitives/popover"

interface BulkActionBarProps extends Omit<ComponentProps<"section">, "children"> {
  /** Hides the bar at zero. */
  count: number
  /** Defaults to the count followed by “selected”. */
  label?: ReactNode
  onClear: () => void
  clearLabel?: string
  /** Use small ghost buttons and put destructive actions last with `tone="danger"`. */
  children: ReactNode
}

/**
 * Shows actions for selected rows on the current page. The actions move into a popover when space
 * runs out.
 */
export function BulkActionBar({
  count,
  label = `${count} selected`,
  onClear,
  clearLabel = "Clear selection",
  "aria-label": ariaLabel = "Selection",
  className,
  children,
  ...props
}: BulkActionBarProps) {
  const bar = useRef<HTMLDivElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const caption = useRef<HTMLSpanElement>(null)
  const inlineWidth = useRef(0)
  const [collapsed, setCollapsed] = useState(false)

  // Cache the inline width to avoid mounting a second copy of the actions for measurement.
  useLayoutEffect(() => {
    const row = bar.current
    const available = row?.parentElement
    const group = actions.current
    const title = caption.current
    if (!row || !available || !group || !title) {
      setCollapsed(false)
      return
    }

    function measure() {
      if (!row || !available || !group || !title) return
      if (!collapsed) inlineWidth.current = group.offsetWidth
      const clipped = title.scrollWidth - title.clientWidth
      const required = row.offsetWidth - group.offsetWidth + inlineWidth.current + clipped
      setCollapsed(inlineWidth.current > 0 && required > available.clientWidth)
    }

    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(available)
    observer.observe(row)
    observer.observe(group)
    return () => observer.disconnect()
  }, [count, collapsed, children, label])

  return (
    <>
      {/* Mount the empty live region first so screen readers announce the first selection. */}
      <span aria-live="polite" className="sr-only">
        {count > 0 ? label : ""}
      </span>
      {count > 0 && (
        <section
          aria-label={ariaLabel}
          className={cn(
            "fixed bottom-6 left-[calc(50%+var(--shell-inset-start,0px)/2)] rtl:left-[calc(50%-var(--shell-inset-start,0px)/2)] pointer-events-none z-40 flex w-full max-w-[calc(100vw-var(--shell-inset-start,0px)-2rem)] -translate-x-1/2 justify-center",
            "fade-in-0 slide-in-from-bottom-2 animate-in duration-150 ease-out-expo",
            className,
          )}
          {...props}
        >
          <div
            ref={bar}
            className="pointer-events-auto flex w-max max-w-full shrink-0 items-center gap-2 rounded-xl border border-edge-float bg-overlay p-1.5 shadow-overlay"
          >
            <span className="flex h-7 min-w-0 items-center gap-1 rounded-md border border-edge border-dashed pe-0.5 ps-2.5 font-medium text-control text-ink tabular-nums">
              <span ref={caption} className="truncate">
                {label}
              </span>
              <Button
                variant="ghost"
                size="xs"
                className="shrink-0"
                aria-label={clearLabel}
                prefix={<CancelIcon />}
                onClick={onClear}
              />
            </span>
            <div ref={actions} className="flex shrink-0 items-center gap-0.5">
              {collapsed ? (
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Selection actions"
                        prefix={<MoreIcon />}
                      />
                    }
                  />
                  <PopoverContent
                    aria-label="Selection actions"
                    side="top"
                    align="end"
                    className="flex w-max min-w-[min(10rem,var(--available-width))] flex-col gap-0.5 p-1 [&>button]:justify-start"
                  >
                    {children}
                  </PopoverContent>
                </Popover>
              ) : (
                children
              )}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
