import type { ComponentProps } from "react"
import { cn } from "../lib/variants"

/**
 * Buttons joined into one control. Each member keeps its own edge and the group draws
 * nothing: the members sit 1px apart, so the rings of two neighbours, each drawn a pixel
 * outside its button, land on the same gap column and read as one divider. The inner corners
 * square off. Meant for bordered (`secondary`) buttons. Nothing clips the group, or the outer
 * rings would be cut.
 *
 * A hovered, focused or open member is lifted above its neighbours, so its darker ring wins on
 * the shared divider as well as on its own outer sides.
 *
 * The ends are found among the members, not the children: an open popup trigger gets
 * hidden focus-guard and `aria-owns` spans rendered beside it, and `:first-child` would move
 * off the button onto one of those the moment the menu opens.
 */
export function ButtonGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "inline-flex gap-px [&>*]:relative [&>*]:rounded-none",
        "[&>*:hover]:z-10 [&>*:focus-visible]:z-10 [&>*[data-popup-open]]:z-10",
        "[&>:nth-child(1_of_:not([aria-hidden]):not([aria-owns]))]:rounded-l-md",
        "[&>:nth-last-child(1_of_:not([aria-hidden]):not([aria-owns]))]:rounded-r-md",
        className,
      )}
      {...props}
    />
  )
}
