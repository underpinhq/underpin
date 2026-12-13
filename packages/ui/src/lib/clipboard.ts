"use client"

import { useCallback, useLayoutEffect, useRef, useState } from "react"

export type CopyStatus = "idle" | "copied" | "failed"

export interface ClipboardOptions {
  /** Milliseconds to show the result. Defaults to 2000. */
  timeout?: number
  /** Runs if the latest copy succeeds. */
  onCopy?: () => void
  /** Use to offer a manual fallback if the latest copy fails. */
  onCopyError?: () => void
}

/**
 * Call `copy(value)` from a user action. Only the latest write can change
 * `status` or run a callback. Unmounting discards pending results.
 */
export function useClipboard({ timeout = 2000, onCopy, onCopyError }: ClipboardOptions = {}) {
  const [status, setStatus] = useState<CopyStatus>("idle")
  const attempt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const resetAt = useRef<number | null>(null)

  const reset = useCallback(() => {
    resetAt.current = null
    setStatus("idle")
  }, [])

  useLayoutEffect(() => {
    // Suspense cleans up layout effects while hidden but keeps the result and its deadline.
    if (resetAt.current !== null) {
      const remaining = resetAt.current - performance.now()
      if (remaining <= 0) reset()
      else timer.current = setTimeout(reset, remaining)
    }

    return () => {
      attempt.current++
      clearTimeout(timer.current)
    }
  }, [reset])

  const copy = useCallback(
    async (value: string) => {
      const current = ++attempt.current
      clearTimeout(timer.current)

      let result: CopyStatus
      try {
        await navigator.clipboard.writeText(value)
        result = "copied"
      } catch {
        // The clipboard can also be unavailable outside a secure context.
        result = "failed"
      }

      if (current !== attempt.current) return
      setStatus(result)
      resetAt.current = performance.now() + timeout
      timer.current = setTimeout(reset, timeout)
      if (result === "copied") onCopy?.()
      else onCopyError?.()
    },
    [timeout, onCopy, onCopyError, reset],
  )

  return { status, copy }
}
