"use client"

import { startTransition, useEffect, useState, useSyncExternalStore } from "react"

// Keep the phone breakpoint aligned with Tailwind’s `sm`.
const BELOW_SM = "(max-width: 39.9375rem)"

export const FROM_LG = "(min-width: 64rem)"

export const POINTER_FINE = "(pointer: fine)"

interface MediaQueryStore {
  subscribe: (onChange: () => void) => () => void
  getSnapshot: () => boolean
}

const stores = new Map<string, MediaQueryStore>()

/** Reads the current match without subscribing. Returns `false` outside the browser. */
export function matchesMedia(query: string): boolean {
  if (typeof matchMedia === "undefined") return false

  return matchMedia(query).matches
}

function storeFor(query: string): MediaQueryStore {
  const existing = stores.get(query)
  if (existing) return existing

  const store: MediaQueryStore = {
    subscribe(onChange) {
      const list = matchMedia(query)
      list.addEventListener("change", onChange)
      return () => list.removeEventListener("change", onChange)
    },
    getSnapshot() {
      return matchesMedia(query)
    },
  }
  stores.set(query, store)

  return store
}

function serverSnapshot() {
  return false
}

/** Subscribes to a media query. Returns `false` on the server. */
export function useMediaQuery(query: string): boolean {
  const { subscribe, getSnapshot } = storeFor(query)

  return useSyncExternalStore(subscribe, getSnapshot, serverSnapshot)
}

/** Tracks whether the viewport is narrower than `sm`. */
export function useBelowSm() {
  return useMediaQuery(BELOW_SM)
}

/** Call inside the popup portal to choose the sheet layout once per opening. */
export function usePopupSheet() {
  const [sheet] = useState(() => matchesMedia(BELOW_SM))

  return sheet
}

/** Updates the sheet layout only while closed so resizing preserves edits in the open popup. */
export function useSheetWhileOpen(open: boolean) {
  const belowSm = useBelowSm()
  const [sheet, setSheet] = useState(belowSm)

  if (!open && sheet !== belowSm) setSheet(belowSm)

  return sheet
}

interface ElementWidthOptions {
  /** Round down to a multiple of this many pixels. Defaults to 1. */
  step?: number
  /** Use a transition for width updates. Defaults to `true`. */
  deferred?: boolean
}

/**
 * Returns the width in pixels or `undefined` until measured. Pass the element from a callback ref
 * so the hook observes late mounts. Set `deferred: false` for an immediate measurement.
 */
export function useElementWidth(
  element: HTMLElement | null,
  { step = 1, deferred = true }: ElementWidthOptions = {},
) {
  const [width, setWidth] = useState<number>()

  useEffect(() => {
    if (!element) return

    function apply(measured: number) {
      const next = measured > 0 ? Math.floor(measured / step) * step : undefined
      if (deferred) startTransition(() => setWidth(next))
      else setWidth(next)
    }

    // The observer reports one frame after layout, too late for an immediate measurement.
    if (!deferred) apply(element.clientWidth)
    const observer = new ResizeObserver(([entry]) => apply(entry?.contentRect.width ?? 0))
    observer.observe(element)
    return () => observer.disconnect()
  }, [element, step, deferred])

  return width
}
