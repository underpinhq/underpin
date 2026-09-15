"use client"

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import type { ReactNode } from "react"
import { controlTextClasses, eyebrowClasses, popoverAnimationClasses } from "../lib/classes"
import { cn, type VariantProps } from "../lib/variants"
import { inputVariants } from "./input"

/**
 * A text field that filters a list of options. Use a Combobox when the committed value has to
 * be one of the items and typing only narrows them down; use an Autocomplete when the value is
 * whatever the user typed and the list merely suggests completions.
 *
 * The parts cover two layouts. In the popup layout `ComboboxContent` portals the list and
 * anchors it under the input. In the inline layout the list is already inside someone else's
 * surface (a Popover, a Dialog), so `ComboboxContent` is left out and `ComboboxList` follows
 * `ComboboxInput` directly.
 */
const Combobox = ComboboxPrimitive.Root

/**
 * The text field. Styled as the package's Input, so a combobox sitting next to a plain field in
 * a form row is the same control with a list behind it. The native `size` attribute is dropped
 * in favour of the Input's size variant: a character count is meaningless on a control this
 * package always stretches to its container.
 */
function ComboboxInput({
  className,
  hover,
  size,
  ...props
}: Omit<ComboboxPrimitive.Input.Props, "size"> & VariantProps<typeof inputVariants>) {
  return (
    <ComboboxPrimitive.Input
      className={cn(inputVariants({ hover, size }), "focus:border-ring", className)}
      {...props}
    />
  )
}

/**
 * The popup the options appear in, for the popup layout only. Holds a `ComboboxList` and,
 * optionally, a `ComboboxEmpty` or `ComboboxStatus` beside it. Both have to be the list's sibling
 * to know whether it is empty. Sized to at least its anchor, so the popup lines up with
 * the control that opened it but a long label still gets the width it needs.
 */
function ComboboxContent({
  className,
  children,
  align,
  side,
  sideOffset = 4,
  ...props
}: ComboboxPrimitive.Popup.Props &
  Pick<ComboboxPrimitive.Positioner.Props, "align" | "side" | "sideOffset">) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        side={side}
        className="isolate z-50"
      >
        <ComboboxPrimitive.Popup
          className={cn(
            "relative z-50 isolate max-h-(--available-height) min-w-(--anchor-width) overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md outline-none backdrop-blur-xs",
            popoverAnimationClasses,
            className,
          )}
          {...props}
        >
          {children}
        </ComboboxPrimitive.Popup>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  )
}

/**
 * The scroller around the items. Takes them as children, or as a function called with each of
 * the root's (filtered) `items`. The second form is what keeps a long list virtual.
 *
 * Renders standalone as well as inside a `ComboboxContent`: with no positioner above it the list
 * registers itself as the anchor, which is how the inline layout works without a `Popup` or a
 * `Positioner`. Nothing sets `--available-height` in that layout, so the height falls back to a
 * fixed cap that keeps the list scrolling inside whatever surface holds it. A Popover's own
 * positioner does set the variable, and it reaches a list inside the popover: give that list a
 * `max-h` of its own, or it grows to the whole room and the popover overflows it by the height
 * of everything else it holds.
 */
function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ComboboxPrimitive.List
      className={cn("max-h-[var(--available-height,18rem)] overflow-y-auto p-1", className)}
      {...props}
    />
  )
}

/**
 * One option. `prefix` leads the label with a glyph that tells the row apart at a glance;
 * `suffix` fills the trailing edge, for the count or shortcut that belongs to the row rather
 * than to its label.
 */
function ComboboxItem({
  className,
  children,
  prefix,
  suffix,
  ...props
}: Omit<ComboboxPrimitive.Item.Props, "prefix"> & {
  prefix?: ReactNode
  suffix?: ReactNode
}) {
  return (
    <ComboboxPrimitive.Item
      className={cn(
        `flex w-full cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 pointer-coarse:min-h-10 ${controlTextClasses} text-secondary-foreground outline-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-accent-foreground`,
        className,
      )}
      {...props}
    >
      {prefix != null && (
        <span className="flex shrink-0 text-muted-foreground [&>svg]:size-4">{prefix}</span>
      )}
      {/* Truncation belongs on a child: `text-overflow` has no effect on a flex container,
          so the same classes on the item itself clip a long label without an ellipsis. */}
      <span className="truncate">{children}</span>
      {suffix != null && (
        <span className="ml-auto text-muted-foreground tabular-nums">{suffix}</span>
      )}
    </ComboboxPrimitive.Item>
  )
}

function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
  return (
    <ComboboxPrimitive.Group className={cn("py-1 first:pt-0 last:pb-0", className)} {...props} />
  )
}

function ComboboxGroupLabel({ className, ...props }: ComboboxPrimitive.GroupLabel.Props) {
  return (
    <ComboboxPrimitive.GroupLabel
      className={cn("px-2 pt-1.5 pb-1", eyebrowClasses, className)}
      {...props}
    />
  )
}

function ComboboxSeparator({ className, ...props }: ComboboxPrimitive.Separator.Props) {
  return (
    <ComboboxPrimitive.Separator
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

/** Stands in for the list while nothing matches the query; renders nothing when something does. */
function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      className={cn(
        `px-3 py-2 ${controlTextClasses} text-muted-foreground empty:m-0 empty:p-0`,
        className,
      )}
      {...props}
    />
  )
}

/**
 * A line for the state of an asynchronously loaded list, announced politely as it changes. Its
 * element has to stay mounted for screen readers to catch that change, so render it
 * unconditionally and vary its children instead; it collapses to nothing while it has none.
 */
function ComboboxStatus({ className, ...props }: ComboboxPrimitive.Status.Props) {
  return (
    <ComboboxPrimitive.Status
      className={cn(
        `px-3 py-2 ${controlTextClasses} text-muted-foreground empty:m-0 empty:p-0`,
        className,
      )}
      {...props}
    />
  )
}

export {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxSeparator,
  ComboboxStatus,
}
