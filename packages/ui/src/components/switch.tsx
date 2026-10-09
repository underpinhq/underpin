"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { interactiveVariants } from "../lib/interactive"
import { cn } from "../lib/variants"

/**
 * Base UI renders the switch as a `<span role="switch">`, so a disabled one carries
 * `data-disabled` and never matches `:disabled`: the state and hover rules key off the data
 * attribute, and the shared pointer cursor is set here for the same reason.
 */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  // Merged outside `variants`, which cannot take Base UI's state-function `className`.
  return (
    <SwitchPrimitive.Root
      className={cn(
        interactiveVariants({ interactive: false }),
        "inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 data-checked:bg-primary data-unchecked:bg-input",
        "not-data-disabled:not-aria-disabled:cursor-pointer hover:not-data-disabled:not-aria-disabled:brightness-95",
        "data-disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 rounded-full bg-background transition-transform duration-200 ease-out-expo data-checked:translate-x-4" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
