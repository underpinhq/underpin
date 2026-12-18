"use client"

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { CheckIcon, DashIcon } from "../../lib/icons"
import { interactiveVariants } from "../../lib/interactive"
import { mergeClassName } from "../../lib/merge-class-name"

/** Use `indeterminate` for partial selection. Supply a label or `aria-labelledby`. */
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      className={mergeClassName(
        className,
        interactiveVariants({ interactive: false }),
        "inline-flex size-4 shrink-0 items-center justify-center rounded-xs border border-edge-strong bg-surface text-brand-on shadow-resting",
        "data-checked:border-transparent data-checked:bg-brand/80",
        "data-indeterminate:border-transparent data-indeterminate:bg-brand/80",
        "not-data-disabled:cursor-pointer",
        "hover:not-data-disabled:not-data-checked:not-data-indeterminate:border-edge-solid",
        "data-disabled:opacity-50",
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex">
        <CheckIcon
          size={12}
          strokeWidth={2}
          absoluteStrokeWidth
          className="in-data-indeterminate:hidden"
        />
        <DashIcon
          size={12}
          strokeWidth={2}
          absoluteStrokeWidth
          className="hidden in-data-indeterminate:block"
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
