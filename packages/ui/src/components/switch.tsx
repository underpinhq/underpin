"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { interactiveVariants } from "../lib/interactive"
import { cn } from "../lib/variants"

/**
 * Base UI renders the switch as a `<span role="switch">`, so a disabled one carries
 * `data-disabled` and never matches `:disabled`: the state and hover rules key off the data
 * attribute, and the shared pointer cursor is set here for the same reason.
 *
 * The thumb is a raised square key as tall as the track and flush with its edge, so the two
 * edges meet and the switch reads as one control. Off, the track is the fill and the thumb
 * carries the strong edge, which darkens under the pointer as a checkbox's does. On, the
 * track and the thumb's edge take the brand, the track at 80% so it sits a shade lighter than
 * the edge around it.
 */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  // Merged outside `variants`, which cannot take Base UI's state-function `className`.
  return (
    <SwitchPrimitive.Root
      className={cn(
        interactiveVariants({ interactive: false }),
        "group/switch inline-flex h-5 w-9 shrink-0 items-center rounded-md shadow-edge",
        "data-unchecked:bg-fill data-checked:bg-brand/80 data-checked:shadow-[0_0_0_1px_var(--color-brand)]",
        "not-data-disabled:not-aria-disabled:cursor-pointer",
        "data-disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block size-5 rounded-md bg-surface shadow-control transition-[translate,box-shadow] duration-200 ease-out-expo",
          "group-hover/switch:not-data-checked:not-data-disabled:shadow-control-hover",
          "data-checked:translate-x-4 data-checked:shadow-[0_0_0_1px_var(--color-brand),0_1px_2px_rgb(0_0_0/8%)]",
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
