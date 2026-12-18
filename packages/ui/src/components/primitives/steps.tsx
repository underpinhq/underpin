import type { ComponentProps } from "react"
import { cn } from "../../lib/variants"

type StepsProps = ComponentProps<"div"> & {
  /** Starts at 1. Pass a number above `total` to mark all steps complete. */
  current: number
  total: number
}

/** Shows progress through a sequence and announces each step to screen readers. */
export function Steps({ className, current, total, ...props }: StepsProps) {
  return (
    <div className={cn("flex gap-1.5", className)} {...props}>
      <p aria-live="polite" className="sr-only">
        {current > total ? "All steps complete" : `Step ${current} of ${total}`}
      </p>

      {Array.from({ length: total }, (_, index) => (
        <div
          key={index}
          aria-hidden
          className={cn(
            "h-1 flex-1 rounded-full transition-colors duration-300 ease-out-expo",
            index < current - 1 && "bg-ink",
            index === current - 1 &&
              "origin-left animate-fill-bar bg-ink-muted motion-reduce:animate-none",
            index > current - 1 && "bg-edge",
          )}
        />
      ))}
    </div>
  )
}
