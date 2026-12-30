"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { createContext, isValidElement, type JSX, memo, use, useRef } from "react"
import { useChoiceScroll } from "../../lib/choice-scroll"
import { mergeClassName } from "../../lib/merge-class-name"
import {
  SEGMENTED_ANCHORED_INDICATOR,
  type SegmentedStyle,
  segmentedVariants,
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
  ...props
}: SegmentedControlProps<Value>) {
  const ref = useRef<HTMLDivElement>(null)
  useChoiceScroll(ref)

  const slots = segmentedVariants({ variant, size })

  return (
    <SegmentedControlContext value={{ variant, size }}>
      <RadioGroupPrimitive ref={ref} className={mergeClassName(className, slots.root())} {...props}>
        <span
          aria-hidden
          className={slots.indicator({ className: SEGMENTED_ANCHORED_INDICATOR })}
        />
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
