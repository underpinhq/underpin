"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { type ReactNode, useId } from "react"
import { descriptionClasses } from "../lib/classes"
import { interactiveVariants } from "../lib/interactive"
import { cn } from "../lib/variants"

/**
 * One choice out of a few, each shown at once with what it means. Arrow keys move the choice,
 * as in any radio group. A choice between two states is a `Switch`; a longer list is a
 * `Select`.
 */
function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return <RadioGroupPrimitive className={cn("flex flex-col gap-2", className)} {...props} />
}

/**
 * The 16px round control. Base UI renders a `<span role="radio">` beside a hidden input, so a
 * disabled one carries `data-disabled` rather than matching `:disabled`, as with `Checkbox`.
 */
function Radio({ className, ...props }: RadioPrimitive.Root.Props) {
  // Merged outside `variants`, which cannot take Base UI's state-function `className`.
  return (
    <RadioPrimitive.Root
      className={cn(
        interactiveVariants({ hover: false, bordered: true }),
        "inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-card",
        "data-checked:bg-foreground data-checked:shadow-[0_0_0_1px_var(--color-foreground)]",
        "not-data-disabled:cursor-pointer data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <RadioPrimitive.Indicator className="size-1.5 rounded-full bg-card" />
    </RadioPrimitive.Root>
  )
}

interface RadioCardProps extends Omit<RadioPrimitive.Root.Props, "children"> {
  label: ReactNode
  /** What the choice means, under the label. */
  description?: ReactNode
  /** Beside the label, e.g. a "Default" badge. */
  badge?: ReactNode
}

/**
 * A choice as a card: the radio, then its label and what it means. The whole card is the
 * `<label>`, so a click anywhere on it picks the choice; the chosen card takes the muted fill.
 */
function RadioCard({ label, description, badge, className, ...props }: RadioCardProps) {
  const id = useId()
  const descriptionId = `${id}-description`

  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-2.5 rounded-lg bg-card px-3.5 py-3 shadow-edge transition-colors duration-75",
        "hover:bg-muted/50 has-data-checked:bg-muted",
        "has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50",
        className,
      )}
    >
      {/* The card dims as a whole, so the radio does not dim a second time inside it. */}
      <Radio
        aria-labelledby={id}
        aria-describedby={description ? descriptionId : undefined}
        className="mt-0.5 data-disabled:opacity-100"
        {...props}
      />

      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-2 font-medium text-sm">
          <span id={id}>{label}</span>
          {badge}
        </span>
        {description && (
          <span id={descriptionId} className={descriptionClasses}>
            {description}
          </span>
        )}
      </span>
    </label>
  )
}

export { Radio, RadioCard, RadioGroup }
