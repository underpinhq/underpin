import type { ComponentProps } from "react"
import { cn } from "../lib/variants"

/**
 * Buttons joined into one control: the inner corners square off and each button overlaps its
 * neighbour's border by a pixel, so the row reads as a single outline. Meant for bordered
 * (`secondary`) buttons. A hovered, focused or open member is lifted above its neighbours, so
 * its border and focus ring are not cut by the one overlapping it.
 */
export function ButtonGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "inline-flex [&>*]:rounded-none [&>*:first-child]:rounded-l-md [&>*:last-child]:rounded-r-md [&>*:not(:first-child)]:-ml-px [&>*:focus-visible]:z-10 [&>*[data-popup-open]]:z-10",
        className,
      )}
      {...props}
    />
  )
}
