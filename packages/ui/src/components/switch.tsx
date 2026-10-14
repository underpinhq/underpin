"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { interactiveVariants } from "../lib/interactive"
import { cn } from "../lib/variants"

/**
 * Base UI renders the switch as a `<span role="switch">`, so a disabled one carries
 * `data-disabled` and never matches `:disabled`: the state and hover rules key off the data
 * attribute, and the shared pointer cursor is set here for the same reason. The off track is
 * the muted ink, dark enough that the canvas-coloured thumb reads against it. Its hover stays
 * `brightness-95`: a lighter track in dark mode would read as on.
 */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  // Merged outside `variants`, which cannot take Base UI's state-function `className`.
  return (
    <SwitchPrimitive.Root
      className={cn(
        interactiveVariants({ interactive: false }),
        "inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 data-checked:bg-ink data-unchecked:bg-ink-muted",
        "not-data-disabled:not-aria-disabled:cursor-pointer hover:not-data-disabled:not-aria-disabled:brightness-95",
        "data-disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {/* The shadow keeps the thumb's edge crisp on either track. */}
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 rounded-full bg-canvas shadow-[0_1px_2px_rgb(0_0_0/15%)] transition-transform duration-200 ease-out-expo data-checked:translate-x-4" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
