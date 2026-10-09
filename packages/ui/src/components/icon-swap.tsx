import type { ReactNode } from "react"
import { cn } from "../lib/variants"

interface IconPairProps {
  active: boolean
  from: ReactNode
  to: ReactNode
  value?: never
  marks?: never
  className?: string
}

interface IconSetProps<T extends string> {
  /** The key of the mark on show. */
  value: T
  marks: Record<T, ReactNode>
  active?: never
  from?: never
  to?: never
  className?: string
}

type IconSwapProps<T extends string> = IconPairProps | IconSetProps<T>

const swap = [
  "col-start-1 row-start-1 grid place-items-center",
  "transition-[opacity,filter,scale] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
  "motion-reduce:transition-[opacity] motion-reduce:scale-100 motion-reduce:blur-none",
]
const shown = "scale-100 opacity-100 blur-none"
const hidden = "scale-[0.25] opacity-0 blur-[4px]"

/**
 * Marks that share one spot and cross-fade with a state, all mounted so leaving a state animates
 * as well as entering it: `from` and `to` switched by `active`, or any number of `marks` with
 * `value` naming the one on show. The spot is as large as the largest mark. Reduced motion drops
 * the travel and keeps the crossfade: the mark still changes, it just no longer grows into place.
 */
export function IconSwap<T extends string>(props: IconSwapProps<T>) {
  const marks: [string, ReactNode][] =
    props.marks === undefined
      ? [
          ["from", props.from],
          ["to", props.to],
        ]
      : Object.entries(props.marks)
  const current = props.marks === undefined ? (props.active ? "to" : "from") : props.value

  return (
    <span className={cn("grid place-items-center", props.className)}>
      {marks.map(([key, mark]) => (
        <span
          key={key}
          aria-hidden={key !== current}
          className={cn(swap, key === current ? shown : hidden)}
        >
          {mark}
        </span>
      ))}
    </span>
  )
}
