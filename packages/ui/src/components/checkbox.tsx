"use client"

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { CheckIcon, DashIcon } from "../lib/icons"
import { interactiveVariants } from "../lib/interactive"
import { cn } from "../lib/variants"

/**
 * A checkbox with a mixed state (`indeterminate`), for a matrix of settings, for the row that
 * stands for several others (`role="switch"` has no mixed state), and for an option of a
 * one-off action inside a dialog. A lone setting that stays on or off is a `Switch`.
 *
 * The resting edge is `--color-input`, not the library's `--color-border` edge, which is too
 * faint to find a 16px box by. Base UI renders a `<span role="checkbox">` beside a hidden
 * input, so a disabled one carries `data-disabled` rather than matching `:disabled`, as with
 * `Switch`. Wrap it in a `<label>` with its text, or point `aria-labelledby` at the text.
 */
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  // Merged outside `variants`, which cannot take Base UI's state-function `className`.
  return (
    <CheckboxPrimitive.Root
      className={cn(
        interactiveVariants({ hover: false }),
        "inline-flex size-4 shrink-0 items-center justify-center rounded-sm bg-card text-background shadow-[0_0_0_1px_var(--color-input)]",
        "data-checked:bg-foreground data-checked:shadow-[0_0_0_1px_var(--color-foreground)]",
        "data-indeterminate:bg-foreground data-indeterminate:shadow-[0_0_0_1px_var(--color-foreground)]",
        "not-data-disabled:cursor-pointer hover:not-data-disabled:brightness-95",
        "data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex">
        <CheckIcon
          size={12}
          strokeWidth={2.5}
          absoluteStrokeWidth
          className="in-data-indeterminate:hidden"
        />
        <DashIcon
          size={12}
          strokeWidth={2.5}
          absoluteStrokeWidth
          className="hidden in-data-indeterminate:block"
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
