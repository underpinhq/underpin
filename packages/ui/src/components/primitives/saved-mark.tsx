"use client"

import { type ReactNode, useEffect, useState } from "react"
import { CheckIcon } from "../../lib/icons"
import { cn } from "../../lib/variants"

// Keep the mark mounted so another save can reverse a fade-out.
const markClasses = [
  "inline-flex items-center gap-1 font-medium text-success-ink text-xs",
  "transition-[opacity,filter,translate] motion-reduce:transition-opacity",
]
const markShownClasses = "opacity-100 blur-none translate-x-0 duration-200 ease-swap"
const markHiddenClasses = [
  "pointer-events-none opacity-0 blur-[4px] -translate-x-1 duration-150 ease-out",
  "motion-reduce:blur-none motion-reduce:translate-x-0",
]

const iconClasses = "size-3.5 transition-[scale] duration-200 ease-swap motion-reduce:scale-100"

interface SavedMarkProps {
  /** Increment after each save to show the mark and restart its timer. */
  saves: number
  /** Milliseconds before the mark fades. Defaults to 2000. */
  duration?: number
  label?: ReactNode
  className?: string
}

/** Confirms each autosave beside the field and announces it to screen readers. */
export function SavedMark({ saves, duration = 2000, label = "Saved", className }: SavedMarkProps) {
  const [visible, setVisible] = useState(false)
  const [seen, setSeen] = useState(saves)

  if (saves !== seen) {
    setSeen(saves)
    setVisible(true)
  }

  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => setVisible(false), duration)
    return () => clearTimeout(timer)
  }, [visible, saves, duration])

  return (
    <span className={cn("inline-flex items-center align-middle", className)}>
      <span aria-hidden className={cn(markClasses, visible ? markShownClasses : markHiddenClasses)}>
        <CheckIcon className={cn(iconClasses, visible ? "scale-100" : "scale-[0.25]")} />
        {label}
      </span>

      <output className="sr-only">{visible && label}</output>
    </span>
  )
}
