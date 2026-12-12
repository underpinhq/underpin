"use client"

import { type ComponentProps, type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { CancelIcon, MoreIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

interface BulkActionBarProps extends Omit<ComponentProps<"section">, "children"> {
  /** How many rows are selected. The bar shows while there is at least one. */
  count: number
  /** The selection as text, formatted by the caller. */
  label?: ReactNode
  onClear: () => void
  clearLabel?: string
  /**
   * The actions for the selection: small ghost buttons, the destructive one last with
   * `tone="danger"`.
   */
  children: ReactNode
}

/**
 * Floats at the bottom centre of the page while rows are selected: "N selected" with a cross
 * that clears the selection, then the actions for it. It owns the selection count, so the footer
 * band never shows one. A selection covers the current page only.
 *
 * Inside a `Shell` it centres on the content column, past the rail, through the
 * `--shell-inset-start` the shell sets, and on the viewport without one. The inset is logical: in
 * a right-to-left page the rail sits on the right, so the bar moves left instead.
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

  // Remember the width of the actions while they are in the popup. Measuring a second
  // copy would mount the caller's buttons and any dialogs they open twice.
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
      {/* Mounted while nothing is selected too: a screen reader skips the text a live region
          is born with, so the first selection would go unannounced. */}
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
