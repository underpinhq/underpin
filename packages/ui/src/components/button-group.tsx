import type { ComponentProps } from "react"
import { cn } from "../lib/variants"

/**
 * Buttons joined into one control. Each member keeps its own border and the group draws
 * nothing: every member after the first overlaps its neighbour by 1px, so two borders make one
 * divider. The inner corners square off. Meant for bordered (`secondary`) buttons. A hovered,
 * open or focused member is lifted above its neighbours, so its border and focus outline run
 * round all four sides. A pressed member stays in line, since a 1px drop would step it out of
 * the group, and darkens instead.
 *
 * The ends are found among the members, not the children: an open popup trigger gets
 * hidden focus-guard and `aria-owns` spans rendered beside it, a member under `DisabledReason`
 * a `hidden` reason, and `:first-child` would move off the button onto one of those.
 */
export function ButtonGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "inline-flex [&>*]:relative [&>*]:rounded-none",
        "[&>*]:active:translate-y-0! [&>:not([aria-disabled=true])]:active:bg-fill!",
        "[&>*:hover]:z-10 [&>*:focus-visible]:z-10 [&>*[data-popup-open]]:z-10",
        "[&>:nth-child(1_of_:not([aria-hidden]):not([aria-owns]):not([hidden]))]:rounded-l-md",
        "[&>:nth-last-child(1_of_:not([aria-hidden]):not([aria-owns]):not([hidden]))]:rounded-r-md",
        "[&>:not(:nth-child(1_of_:not([aria-hidden]):not([aria-owns]):not([hidden])))]:-ml-px",
        className,
      )}
      {...props}
    />
  )
}
