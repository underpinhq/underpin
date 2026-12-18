"use client"

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete"
import {
  POPUP_SIDE_OFFSET,
  popoverAnimationClasses,
  popupEmptyClasses,
  popupItemClasses,
  popupSurfaceClasses,
} from "../../lib/classes"
import { mergeClassName } from "../../lib/merge-class-name"
import type { VariantProps } from "../../lib/variants"
import { inputVariants, passwordManagerAttributes, type PasswordManagerProps } from "./input"

/** Suggests matches as the user types. Use `Combobox` when the value must come from the list. */
const Autocomplete = AutocompletePrimitive.Root

function AutocompleteInput({
  className,
  interactive,
  size,
  allowPasswordManager,
  ...props
}: AutocompletePrimitive.Input.Props & VariantProps<typeof inputVariants> & PasswordManagerProps) {
  return (
    <AutocompletePrimitive.Input
      className={mergeClassName(className, inputVariants({ interactive, size }))}
      {...passwordManagerAttributes(allowPasswordManager)}
      {...props}
    />
  )
}

/** Place `AutocompleteEmpty` beside `AutocompleteList` to handle searches with no matches. */
function AutocompleteContent({
  className,
  children,
  align,
  side,
  sideOffset = POPUP_SIDE_OFFSET,
  ...props
}: AutocompletePrimitive.Popup.Props &
  Pick<AutocompletePrimitive.Positioner.Props, "align" | "side" | "sideOffset">) {
  return (
    <AutocompletePrimitive.Portal>
      <AutocompletePrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        side={side}
        className="isolate z-50"
      >
        <AutocompletePrimitive.Popup
          className={mergeClassName(
            className,
            popupSurfaceClasses,
            "relative z-50 isolate max-h-(--available-height) w-(--anchor-width) overflow-hidden outline-none",
            popoverAnimationClasses,
          )}
          {...props}
        >
          {children}
        </AutocompletePrimitive.Popup>
      </AutocompletePrimitive.Positioner>
    </AutocompletePrimitive.Portal>
  )
}

/** Accepts items as children or a render function for each filtered item. */
function AutocompleteList({ className, ...props }: AutocompletePrimitive.List.Props) {
  return (
    <AutocompletePrimitive.List
      className={mergeClassName(
        className,
        "max-h-(--available-height) overflow-y-auto overscroll-contain p-1",
      )}
      {...props}
    />
  )
}

function AutocompleteItem({ className, children, ...props }: AutocompletePrimitive.Item.Props) {
  return (
    <AutocompletePrimitive.Item
      className={mergeClassName(className, popupItemClasses, "w-full px-2")}
      {...props}
    >
      {/* Text truncation needs a child of the flex container. */}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </AutocompletePrimitive.Item>
  )
}

function AutocompleteEmpty({ className, ...props }: AutocompletePrimitive.Empty.Props) {
  return (
    <AutocompletePrimitive.Empty
      className={mergeClassName(className, popupEmptyClasses)}
      {...props}
    />
  )
}

export {
  Autocomplete,
  AutocompleteInput,
  AutocompleteContent,
  AutocompleteList,
  AutocompleteItem,
  AutocompleteEmpty,
}
