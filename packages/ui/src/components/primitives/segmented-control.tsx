"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { createContext, isValidElement, type JSX, memo, use, useState } from "react"
import { useChoiceScroll } from "../../lib/choice-scroll"
import { mergeClassName } from "../../lib/merge-class-name"
import {
  SEGMENTED_INDICATOR_BOX,
  SEGMENTED_UNMEASURED_KEY,
  type SegmentedStyle,
  segmentedVariants,
  useSegmentedIndicator,
} from "../../lib/segmented"
import type { VariantProps } from "../../lib/variants"

const SegmentedControlContext = createContext<SegmentedStyle>({
  variant: "segmented",
  size: "md",
})

export type SegmentedControlProps<Value> = RadioGroupPrimitive.Props<Value> &
  VariantProps<typeof segmentedVariants>

/**
 * Presents a short set of mutually exclusive choices as a radio group. Use `Tabs` when each option
 * opens its own panel.
 */
function SegmentedControl<Value>({
  className,
  children,
  variant = "segmented",
  size = "md",
  value,
  defaultValue,
  onValueChange,
  ...props
}: SegmentedControlProps<Value>) {
  // Track uncontrolled changes so the indicator can measure the new selection.
  const [uncontrolled, setUncontrolled] = useState(defaultValue)
  const ref = useSegmentedIndicator(value ?? uncontrolled)
  useChoiceScroll(ref)

  const slots = segmentedVariants({ variant, size })

  return (
    <SegmentedControlContext value={{ variant, size }}>
      <RadioGroupPrimitive
        ref={ref}
        value={value}
        defaultValue={defaultValue}
        className={mergeClassName(
          className,
          slots.root(),
          variant === "segmented"
            ? SEGMENTED_UNMEASURED_KEY
            : "[&:not([data-measured])_[data-checked]]:bg-fill",
        )}
        onValueChange={(next, eventDetails) => {
          setUncontrolled(next)
          onValueChange?.(next, eventDetails)
        }}
        {...props}
      >
        <span aria-hidden className={slots.indicator({ className: SEGMENTED_INDICATOR_BOX })} />
        {children}
      </RadioGroupPrimitive>
    </SegmentedControlContext>
  )
}

export type SegmentedControlItemProps<Value> = RadioPrimitive.Root.Props<Value>

/** Give icon-only options an `aria-label`. */
const SegmentedControlItem = memo(function SegmentedControlItem<Value>({
  className,
  ...props
}: SegmentedControlItemProps<Value>) {
  const { variant, size } = use(SegmentedControlContext)
  const icon = Boolean(props["aria-label"]) && isValidElement(props.children)

  return (
    <RadioPrimitive.Root
      className={mergeClassName(
        className,
        segmentedVariants({ variant, size, icon }).item(),
        "not-data-disabled:cursor-pointer data-disabled:opacity-50 data-checked:text-ink",
      )}
      {...props}
    />
  )
}) as <Value>(props: SegmentedControlItemProps<Value>) => JSX.Element

export { SegmentedControl, SegmentedControlItem }
