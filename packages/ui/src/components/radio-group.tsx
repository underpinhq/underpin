"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { type ReactNode, useId } from "react"
import { formatIdList } from "../lib/aria"
import { descriptionClasses } from "../lib/classes"
import { interactiveVariants } from "../lib/interactive"
import { cn } from "../lib/variants"
import { useDisabledReason } from "./disabled-reason"
import { showTooltip, Tooltip } from "./tooltip"

/** Selects one of several visible options. Arrow keys move the selection. */
function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return <RadioGroupPrimitive className={cn("flex flex-col gap-2", className)} {...props} />
}

/** Renders an option inside a `RadioGroup`. */
function Radio({ className, ...props }: RadioPrimitive.Root.Props) {
  // Base UI renders a span, so :disabled never matches.
  // Merged outside `variants`, which cannot take Base UI's state-function `className`.
  return (
    <RadioPrimitive.Root
      className={cn(
        interactiveVariants({ interactive: false }),
        "inline-flex size-4 shrink-0 items-center justify-center rounded-full border border-edge-strong bg-surface shadow-resting",
        "data-checked:border-brand data-checked:bg-brand/80",
        "hover:not-data-disabled:not-data-checked:border-edge-solid",
        "not-data-disabled:cursor-pointer data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <RadioPrimitive.Indicator className="size-1.5 rounded-full bg-brand-on" />
    </RadioPrimitive.Root>
  )
}

interface RadioCardProps extends Omit<RadioPrimitive.Root.Props, "children"> {
  label: ReactNode
  description?: ReactNode
  badge?: ReactNode
  /** Keeps the option reachable by arrow keys so users can hear why it is unavailable. */
  disabledReason?: string
}

/** Makes the whole card selectable, including its label and description. */
function RadioCard({
  label,
  description,
  badge,
  disabledReason,
  readOnly,
  className,
  ...props
}: RadioCardProps) {
  const id = useId()
  const descriptionId = `${id}-description`
  const reason = useDisabledReason(
    disabledReason,
    formatIdList(!!description && descriptionId, props["aria-describedby"]),
  )

  return (
    <Tooltip id={reason.triggerId} tooltip={disabledReason} side="top">
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- The radio handles keys. A tap opens the reason. */}
      <label
        className={cn(
          "flex cursor-pointer items-start gap-2.5 rounded-lg border bg-surface px-3.5 py-3 transition-colors duration-75",
          "has-data-checked:bg-fill",
          "has-data-disabled:pointer-events-none has-data-disabled:opacity-50",
          disabledReason
            ? "cursor-not-allowed opacity-50"
            : "hover:not-has-data-checked:bg-fill-subtle",
          className,
        )}
        onClick={disabledReason ? () => showTooltip(reason.triggerId) : undefined}
      >
        <Radio
          // Preserve the caller's description alongside the card description and disabled reason.
          {...props}
          aria-labelledby={id}
          aria-describedby={reason.describedBy}
          readOnly={readOnly === true || !!disabledReason}
          className={cn("mt-0.5 data-disabled:opacity-100", disabledReason && "cursor-not-allowed")}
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

        {reason.reasonText}
      </label>
    </Tooltip>
  )
}

export { Radio, RadioCard, RadioGroup }
