"use client"

import { Select as SelectPrimitive } from "@base-ui/react/select"
import type { ReactNode } from "react"
import {
  POPUP_SIDE_OFFSET,
  popoverAnimationClasses,
  popupGroupLabelClasses,
  popupItemClasses,
  popupSeparatorClasses,
  popupSurfaceClasses,
} from "../lib/classes"
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, ChevronsUpDownIcon } from "../lib/icons"
import { cn, variants, type VariantProps } from "../lib/variants"
import { inputVariants } from "./input"

const Select = SelectPrimitive.Root
const SelectGroup = SelectPrimitive.Group
const SelectValue = SelectPrimitive.Value

function SelectTrigger({
  children,
  className,
  hover = true,
  size,
  ...props
}: SelectPrimitive.Trigger.Props & VariantProps<typeof inputVariants>) {
  return (
    <SelectPrimitive.Trigger
      className={inputVariants({
        hover,
        size,
        className: cn("flex items-center justify-between", className),
      })}
      {...props}
    >
      <span className="truncate">{children}</span>

      <SelectPrimitive.Icon
        render={<ChevronsUpDownIcon className="ml-1 size-4 shrink-0 opacity-50" />}
      />
    </SelectPrimitive.Trigger>
  )
}

function SelectScrollUpButton({ className, ...props }: SelectPrimitive.ScrollUpArrow.Props) {
  return (
    <SelectPrimitive.ScrollUpArrow
      className={cn("flex cursor-pointer items-center justify-center py-1", className)}
      {...props}
    >
      <ChevronUpIcon />
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton({ className, ...props }: SelectPrimitive.ScrollDownArrow.Props) {
  return (
    <SelectPrimitive.ScrollDownArrow
      className={cn("flex cursor-pointer items-center justify-center py-1", className)}
      {...props}
    >
      <ChevronDownIcon />
    </SelectPrimitive.ScrollDownArrow>
  )
}

const selectScrollButtonVariants = variants({
  base: "absolute inset-x-0 z-10 bg-background animate-in fade-in-0 duration-150 ease-out",
  variants: {
    position: {
      top: "top-0 mask-b-from-0",
      bottom: "bottom-0 mask-t-from-0",
    },
  },
})

function SelectContent({
  className,
  children,
  align,
  side,
  sideOffset = POPUP_SIDE_OFFSET,
  alignItemWithTrigger = false,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    "align" | "side" | "sideOffset" | "alignItemWithTrigger"
  >) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        side={side}
        alignItemWithTrigger={alignItemWithTrigger}
        className="isolate z-50"
      >
        <SelectPrimitive.Popup
          className={cn(
            popupSurfaceClasses,
            "relative z-50 isolate max-h-(--available-height) min-w-(--anchor-width) overflow-hidden outline-none",
            !alignItemWithTrigger && popoverAnimationClasses,
            className,
          )}
          {...props}
        >
          <SelectScrollUpButton className={selectScrollButtonVariants({ position: "top" })} />
          {/* The list is the scroller (not the popup), so the scroll arrows can overlay it. */}
          <SelectPrimitive.List className="max-h-(--available-height) overflow-y-auto p-1">
            {children}
          </SelectPrimitive.List>
          <SelectScrollDownButton className={selectScrollButtonVariants({ position: "bottom" })} />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
  return <SelectPrimitive.GroupLabel className={cn(popupGroupLabelClasses, className)} {...props} />
}

/**
 * One option. The check marks the selected one from a gutter on the left, unless the item
 * carries a `prefix`: a glyph and a tick both on the left would read as two columns, so the
 * glyph takes the gutter and the check moves to the end of the row.
 */
function SelectItem({
  className,
  children,
  label,
  prefix,
  ...props
}: Omit<SelectPrimitive.Item.Props, "prefix"> & { prefix?: ReactNode }) {
  return (
    <SelectPrimitive.Item
      label={label ?? (typeof children === "string" ? children : undefined)}
      className={cn(
        popupItemClasses,
        "relative w-full pointer-coarse:min-h-10 data-selected:font-medium data-selected:text-foreground",
        prefix != null ? "gap-2 px-2" : "pr-2 pl-8",
        className,
      )}
      {...props}
    >
      {prefix != null ? (
        <span className="flex shrink-0 text-muted-foreground [&>svg]:size-4">{prefix}</span>
      ) : (
        <span className="absolute left-2 flex size-4 items-center justify-center">
          <SelectPrimitive.ItemIndicator>
            <CheckIcon className="size-4" />
          </SelectPrimitive.ItemIndicator>
        </span>
      )}

      <SelectPrimitive.ItemText className="truncate">{children}</SelectPrimitive.ItemText>

      {prefix != null && (
        <SelectPrimitive.ItemIndicator className="ml-auto flex shrink-0 items-center">
          <CheckIcon className="size-4" />
        </SelectPrimitive.ItemIndicator>
      )}
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
  return <SelectPrimitive.Separator className={cn(popupSeparatorClasses, className)} {...props} />
}

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
}
