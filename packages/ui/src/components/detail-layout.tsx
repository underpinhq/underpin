"use client"

import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react"
import { cn } from "../lib/variants"

/**
 * Room a pinned side column keeps in the window: 8px below the page header and 20px above the
 * window's bottom edge.
 */
const STICKY_MARGIN = 28

/** The height a sticky page header publishes on the document, or 0 with none pinned. */
function getPageHeaderHeight() {
  return (
    Number.parseFloat(document.documentElement.style.getPropertyValue("--page-header-height")) || 0
  )
}

/**
 * Whether the side column fits the window below the page header, so pinning it never pushes
 * its top out of view. Measured again when the column or the window changes size.
 */
function useFitsWindow(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  const [fits, setFits] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!enabled || !element) return

    function measure() {
      if (element) {
        setFits(element.offsetHeight + getPageHeaderHeight() + STICKY_MARGIN <= window.innerHeight)
      }
    }

    measure()
    window.addEventListener("resize", measure, { passive: true })
    window.addEventListener("scroll", measure, { passive: true })
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure)
    resize?.observe(element)

    return () => {
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure)
      resize?.disconnect()
    }
  }, [ref, enabled])

  return enabled && fits
}

export interface DetailLayoutProps extends ComponentProps<"div"> {
  /**
   * The record's state, such as whether it is live: the first card of the side column, and on a
   * phone the first block of the page, above the main column.
   */
  status?: ReactNode
  /** The side column's cards, under `status`. On a phone they follow the main column. */
  aside?: ReactNode
  /**
   * The foot of the side column, under its last card: the record's ID, Created and Updated as a
   * `FactList` with `variant="plain"`.
   */
  asideFooter?: ReactNode
  /**
   * Keep the side column in view below the page header while the page scrolls, from `lg` up.
   * It pins only while it fits the window, so a tall column scrolls with the page instead.
   */
  sticky?: boolean
}

/**
 * A record's detail page below its header: the main column on the left and a 360px side column
 * of `FactsCard`s on the right, from `lg` up. Under `lg` the two stack, with `status` first.
 */
export function DetailLayout({
  status,
  aside,
  asideFooter,
  sticky = false,
  className,
  children,
  ...props
}: DetailLayoutProps) {
  const sideRef = useRef<HTMLDivElement>(null)
  const sideFits = useFitsWindow(sideRef, sticky)
  // A slot left out by a condition holds `false`, which `??` would keep, so test each for truth.
  const hasSide = [status, aside, asideFooter].some(Boolean)

  return (
    <div
      className={cn(
        "grid items-start gap-5",
        hasSide && "lg:grid-cols-[minmax(0,1fr)_22.5rem]",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-1">{children}</div>

      {/* Under lg the column dissolves into the grid, so `status` can move above the main
          column while the rest follows it. */}
      {hasSide && (
        <div
          ref={sideRef}
          className={cn(
            "flex min-w-0 flex-col gap-5 max-lg:contents lg:col-start-2 lg:row-start-1",
            sideFits && "lg:sticky lg:top-[calc(var(--page-header-height,0px)+--spacing(2))]",
          )}
        >
          {status && <div className="flex min-w-0 flex-col max-lg:-order-1">{status}</div>}
          {aside}
          {asideFooter}
        </div>
      )}
    </div>
  )
}
