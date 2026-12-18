"use client"

import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react"
import { cn } from "../../lib/variants"

// Leave 8px below the header and 20px below the pinned column.
const STICKY_MARGIN = 28

function getPageHeaderHeight() {
  return (
    Number.parseFloat(document.documentElement.style.getPropertyValue("--page-header-height")) || 0
  )
}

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
  /** Appears above the main content on small screens. */
  status?: ReactNode
  /** Appears below the main content on small screens. */
  aside?: ReactNode
  /** Content below the last side card, such as a record ID or timestamps. */
  asideFooter?: ReactNode
  /** Pins the side column below the header on large screens when it fits the window. */
  sticky?: boolean
}

/**
 * Arranges a record's main content and side cards in two columns. Small screens stack the cards
 * and show the status first.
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
