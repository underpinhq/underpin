import type { ComponentProps } from "react"
import { cn } from "../lib/variants"

/**
 * Buttons joined into one control. Each member keeps its own edge and the group draws
 * nothing: the members sit 1px apart, so the rings of two neighbours, each drawn a pixel
 * outside its button, land on the same gap column. The edge colour is translucent, and two
 * rings on one column would stack into a divider darker than the outer edge, so each member
 * clips its left ring off its surface layer and the divider is its left neighbour's right ring.
 * The inner corners square off. Meant for bordered (`secondary`) buttons. Nothing clips the
 * group, or the outer rings would be cut.
 *
 * A hovered or open member takes the divider on its left back, while its left neighbour clips
 * its right ring instead, so the member's darker ring runs round all four sides alone. It is
 * also lifted above its neighbours, as a focused one is, so its focus outline is not covered.
 *
 * The ends are found among the members, not the children: an open popup trigger gets
 * hidden focus-guard and `aria-owns` spans rendered beside it, a member under `DisabledReason`
 * a `hidden` reason, and `:first-child` would move off the button onto one of those.
 */
export function ButtonGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "inline-flex gap-px [&>*]:relative [&>*]:rounded-none",
        "[&>*:hover]:z-10 [&>*:focus-visible]:z-10 [&>*[data-popup-open]]:z-10",
        "[&>:nth-child(1_of_:not([aria-hidden]):not([aria-owns]):not([hidden]))]:rounded-l-md",
        "[&>:nth-last-child(1_of_:not([aria-hidden]):not([aria-owns]):not([hidden]))]:rounded-r-md",
        "[&>*]:before:[clip-path:inset(-1px_var(--edge-right,-1px)_-1px_var(--edge-left,-1px))]",
        "[&>:not(:nth-child(1_of_:not([aria-hidden]):not([aria-owns]):not([hidden]))):not(:hover):not([data-popup-open])]:[--edge-left:0px]",
        "[&>:has(+:hover,+[data-popup-open],+[hidden]+:hover)]:[--edge-right:0px]",
        className,
      )}
      {...props}
    />
  )
}
