import type { ReactNode } from "react"
import { cn } from "../lib/variants"

const swap = [
  "transition-[opacity,filter,scale] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
  "motion-reduce:transition-[opacity] motion-reduce:scale-100 motion-reduce:blur-0",
].join(" ")
const shown = "scale-100 opacity-100 blur-0"
const hidden = "scale-[0.25] opacity-0 blur-[4px]"

interface IconSwapProps {
  active: boolean
  /** Sets the size; `to` is laid over it. */
  from: ReactNode
  to: ReactNode
  className?: string
}

/**
 * Two marks that cross-fade with a state, both mounted so closing animates as well as opening.
 * Reduced motion drops the travel and keeps the crossfade: the mark still changes, it just no
 * longer grows into place.
 */
export function IconSwap({ active, from, to, className }: IconSwapProps) {
  return (
    <span className={cn("relative grid place-items-center", className)}>
      <span
        aria-hidden={!active}
        className={cn("absolute inset-0 grid place-items-center", swap, active ? shown : hidden)}
      >
        {to}
      </span>
      <span
        aria-hidden={active}
        className={cn("grid place-items-center", swap, active ? hidden : shown)}
      >
        {from}
      </span>
    </span>
  )
}
