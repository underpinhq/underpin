import type { ComponentProps } from "react"
import { cn } from "../lib/variants"

/**
 * Buttons joined into one control: the inner corners square off and each button overlaps its
 * neighbour's border by a pixel, so the row reads as a single outline. Meant for bordered
 * (`secondary`) buttons. A hovered, focused or open member is lifted above its neighbours, so
 * its border and focus ring are not cut by the one overlapping it.
 *
 * The ends are found among the members, not the children: an open popup trigger gets
 * hidden focus-guard and `aria-owns` spans rendered beside it, and `:first-child` would move
 * off the button onto one of those the moment the menu opens.
 */
export function ButtonGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "inline-flex [&>*]:rounded-none [&>*:focus-visible]:z-10 [&>*[data-popup-open]]:z-10",
        "[&>:nth-child(1_of_:not([aria-hidden]):not([aria-owns]))]:rounded-l-md",
        "[&>:nth-last-child(1_of_:not([aria-hidden]):not([aria-owns]))]:rounded-r-md",
        "[&>:not(:nth-child(1_of_:not([aria-hidden]):not([aria-owns])))]:-ml-px",
        className,
      )}
      {...props}
    />
  )
}
