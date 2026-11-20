import type { ComponentProps } from "react"
import { cn } from "../lib/variants"

/**
 * Buttons joined into one control, meant for bordered (`secondary`) buttons. Each member keeps
 * its own border: every member after the first drops its left border, so the edge of the one
 * before it is the divider. Edges are translucent, so two borders laid over each other would
 * draw a darker seam. The inner corners square off.
 *
 * Every edge keeps one weight in every state, since a member owns only some of the edges around
 * it. A hovered or open member therefore shows its state by its fill alone, not by a darker
 * edge, which would run round three sides and stop at the divider its neighbour draws. A member
 * paints its fill inside its border, so every edge lies over the group's surface and not over a
 * fill that changes with state. A disabled secondary member fades its content, not the whole
 * button, so its edges and the seams it draws stay as strong as the rest.
 *
 * A hovered, open or focused member is lifted above its neighbours, so its focus outline runs
 * round all four sides. A pressed member stays in line, since a 1px drop would step it out of
 * the group. A secondary member darkens instead; any other variant keeps its own pressed look.
 *
 * The ends are found among the members, not the children: an open popup trigger gets
 * focus-guard and `aria-owns` spans rendered beside it, a member under `DisabledReason` a
 * `hidden` reason, and `:first-child` would move off the button onto one of those. A guard is
 * matched by its `data-base-ui-focus-guard` attribute, not `aria-hidden`: in Safari, Base UI
 * gives it `role="button"` in place of `aria-hidden`, for VoiceOver.
 */
export function ButtonGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "inline-flex rounded-md bg-surface",
        "[&>*]:relative [&>*]:rounded-none [&>*]:bg-clip-padding [&>*]:border-edge-strong!",
        "[&>*]:active:translate-y-0!",
        "[&>[data-variant=secondary]:not(:disabled):not([aria-disabled=true])]:active:bg-fill!",
        "[&>[data-variant=secondary]:is(:disabled,[aria-disabled=true]):not([data-pending])]:opacity-100!",
        "[&>[data-variant=secondary]:is(:disabled,[aria-disabled=true]):not([data-pending])>*]:opacity-50",
        "[&>*:hover]:z-10 [&>*:focus-visible]:z-10 [&>*[data-popup-open]]:z-10",
        "[&>:nth-child(1_of_:not([data-base-ui-focus-guard]):not([aria-owns]):not([hidden]))]:rounded-l-md",
        "[&>:nth-last-child(1_of_:not([data-base-ui-focus-guard]):not([aria-owns]):not([hidden]))]:rounded-r-md",
        "[&>:not(:nth-child(1_of_:not([data-base-ui-focus-guard]):not([aria-owns]):not([hidden])))]:border-l-0",
        className,
      )}
      {...props}
    />
  )
}
