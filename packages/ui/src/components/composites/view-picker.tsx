"use client"

import { mergeClassName } from "../../lib/merge-class-name"
import {
  SegmentedControl,
  SegmentedControlItem,
  type SegmentedControlProps,
} from "../primitives/segmented-control"

export interface ViewPickerProps<T extends string> extends Omit<
  SegmentedControlProps<T>,
  "value" | "defaultValue" | "onValueChange" | "onChange"
> {
  value: T
  /** The default view has no `view` parameter. */
  defaultValue: T
  options: { value: T; label: string }[]
  onChange: (view: T | undefined) => void
}

/** Switches views and emits `undefined` for the default so the route can drop `?view=`. */
export function ViewPicker<T extends string>({
  value,
  defaultValue,
  options,
  onChange,
  className,
  ...props
}: ViewPickerProps<T>) {
  return (
    <SegmentedControl
      className={mergeClassName(className, "max-w-full overflow-x-auto [scrollbar-width:none]")}
      value={value}
      onValueChange={(next: T) => onChange(next === defaultValue ? undefined : next)}
      {...props}
    >
      {options.map(option => (
        <SegmentedControlItem
          className="shrink-0 focus-visible:-outline-offset-2"
          key={option.value}
          value={option.value}
        >
          {option.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}
