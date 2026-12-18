import type { ComponentProps } from "react"
import { cn } from "../../lib/variants"

/** Joins related `secondary` buttons of the same size (`sm` or `md`). */
export function ButtonGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="button-group"
      className={cn(
        "inline-flex rounded-md bg-surface [&>*]:bg-clip-padding",
        // Skip hidden labels and focus guards when finding the ends. Safari exposes guards as buttons.
        "[&>:not(:nth-child(1_of_:not([data-base-ui-focus-guard]):not([aria-owns]):not([hidden])))]:rounded-s-none",
        "[&>:not(:nth-child(1_of_:not([data-base-ui-focus-guard]):not([aria-owns]):not([hidden])))]:border-s-0",
        "[&>:not(:nth-last-child(1_of_:not([data-base-ui-focus-guard]):not([aria-owns]):not([hidden])))]:rounded-e-none",
        className,
      )}
      {...props}
    />
  )
}
