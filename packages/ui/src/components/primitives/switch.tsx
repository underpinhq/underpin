"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { interactiveVariants } from "../../lib/interactive"
import { mergeClassName } from "../../lib/merge-class-name"
import { cn } from "../../lib/variants"

/** Toggles a setting on or off. Give the switch a visible label or an `aria-label`. */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  // Base UI renders a span, so disabled styles rely on data attributes.
  return (
    <SwitchPrimitive.Root
      className={mergeClassName(
        className,
        interactiveVariants({ interactive: false }),
        "group/switch inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5",
        "data-unchecked:bg-well data-unchecked:shadow-well data-checked:bg-brand/80 aria-invalid:data-unchecked:bg-danger-subtle",
        "not-data-disabled:not-aria-disabled:cursor-pointer",
        "data-disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block size-4 rounded-full border border-edge-strong bg-knob shadow-knob transition-[translate,border-color,background-color] duration-200 ease-out-expo",
          "group-hover/switch:not-data-checked:not-data-disabled:border-edge-solid",
          "data-checked:translate-x-4 data-checked:border-transparent data-checked:bg-knob-on",
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
