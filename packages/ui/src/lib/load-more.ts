"use client"

import { useEffect } from "react"

export interface LoadMoreOptions {
  /** False while a page is in flight, when there is no next page, or after a failed page. */
  enabled: boolean
  onLoad: () => void
  /** How far below the viewport the sentinel starts loading, in pixels. */
  ahead?: number
}

/**
 * Pass the sentinel through `ref={setSentinel}`. Re-enabling the observer can load the next page
 * immediately if the sentinel remains visible.
 */
export function useLoadMore(sentinel: Element | null, { enabled, onLoad, ahead }: LoadMoreOptions) {
  useEffect(() => {
    if (!sentinel || !enabled) return
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) onLoad()
      },
      ahead === undefined ? undefined : { rootMargin: `0px 0px ${ahead}px 0px` },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [sentinel, enabled, onLoad, ahead])
}
