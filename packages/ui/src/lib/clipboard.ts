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

  useLayoutEffect(() => {
    return () => {
      attempt.current++
      clearTimeout(timer.current)
    }
  }, [])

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
      timer.current = setTimeout(() => setStatus("idle"), timeout)
      if (result === "copied") onCopy?.()
      else onCopyError?.()
    },
    [timeout, onCopy, onCopyError],
  )

  return { status, copy }
}
