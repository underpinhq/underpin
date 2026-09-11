"use client"

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete"
import { controlTextClasses, popoverAnimationClasses } from "../lib/classes"
import { cn, type VariantProps } from "../lib/variants"
import { inputVariants } from "./input"

const Autocomplete = AutocompletePrimitive.Root

/**
 * The text field. Styled as the package's Input, so an autocomplete sitting next to a plain
 * field in a form row is the same control with a list behind it.
 */
function AutocompleteInput({
  className,
  hover,
  size,
  ...props
}: AutocompletePrimitive.Input.Props & VariantProps<typeof inputVariants>) {
  return (
    <AutocompletePrimitive.Input
      className={cn(inputVariants({ hover, size }), "focus:border-ring", className)}
      {...props}
    />
  )
}

/**
 * The popup the matches appear in. Holds an `AutocompleteList` and, optionally, an
 * `AutocompleteEmpty` beside it — `Empty` has to be the list's sibling to know it is empty.
 * Sized to the input rather than to the longest match, so a list of paths can't shove the
 * popup past the form.
 */
function AutocompleteContent({
  className,
  children,
  align,
  side,
  sideOffset = 4,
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
          className={cn(
            "relative z-50 isolate max-h-(--available-height) w-(--anchor-width) overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md outline-none backdrop-blur-xs",
            popoverAnimationClasses,
            className,
          )}
          {...props}
        >
          {children}
        </AutocompletePrimitive.Popup>
      </AutocompletePrimitive.Positioner>
    </AutocompletePrimitive.Portal>
  )
}

/**
 * The scroller around the items. Takes them as children, or as a function called with each
 * of the root's (filtered) `items` — the second form is what keeps a long list virtual.
 */
function AutocompleteList({ className, ...props }: AutocompletePrimitive.List.Props) {
  return (
    <AutocompletePrimitive.List
      className={cn("max-h-(--available-height) overflow-y-auto p-1", className)}
      {...props}
    />
  )
}

function AutocompleteItem({ className, children, ...props }: AutocompletePrimitive.Item.Props) {
  return (
    <AutocompletePrimitive.Item
      className={cn(
        `flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 pointer-coarse:min-h-10 ${controlTextClasses} text-secondary-foreground outline-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-accent-foreground`,
        className,
      )}
      {...props}
    >
      {/* Truncation belongs on a child: `text-overflow` has no effect on a flex container,
          so the same classes on the item itself clip a long match without an ellipsis. */}
      <span className="truncate">{children}</span>
    </AutocompletePrimitive.Item>
  )
}

/** Stands in for the list while nothing matches what's typed; renders nothing when it does. */
function AutocompleteEmpty({ className, ...props }: AutocompletePrimitive.Empty.Props) {
  return (
    <AutocompletePrimitive.Empty
      className={cn(
        `px-3 py-2 ${controlTextClasses} text-muted-foreground empty:m-0 empty:p-0`,
        className,
      )}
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
