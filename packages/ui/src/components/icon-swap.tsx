import type { ReactNode } from "react"
import { iconSwapClasses } from "../lib/classes"
import { cn } from "../lib/variants"

const { transition, shown, hidden } = iconSwapClasses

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
        className={cn(
          "absolute inset-0 grid place-items-center",
          transition,
          active ? shown : hidden,
        )}
      >
        {to}
      </span>
      <span
        aria-hidden={active}
        className={cn("grid place-items-center", transition, active ? hidden : shown)}
      >
        {from}
      </span>
    </span>
  )
}
