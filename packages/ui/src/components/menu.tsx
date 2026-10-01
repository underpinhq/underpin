"use client"

import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import type { ComponentProps, ReactNode } from "react"
import {
  POPUP_SIDE_OFFSET,
  popoverAnimationClasses,
  popupGroupLabelClasses,
  popupItemClasses,
  popupSeparatorClasses,
  popupSurfaceClasses,
} from "../lib/classes"
import { CheckIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { MenuReason } from "./disabled-reason"
import { Kbd } from "./kbd"

const Menu = MenuPrimitive.Root
const MenuTrigger = MenuPrimitive.Trigger
const MenuGroup = MenuPrimitive.Group
const MenuRadioGroup = MenuPrimitive.RadioGroup

interface MenuChoiceTrailingProps {
  indicator: ReactNode
  shortcut?: ReactNode
}

/**
 * The end of a checkbox or radio row: a 16px check slot, then the shortcut, so labels keep the
 * row's inset like any other menu row. Beside a shortcut the slot is kept on every row, so the
 * shortcuts line up in one column, and `pl-4` on top of the row's gap is the floor between the
 * label and the shortcut on the widest row of a menu sized to its content. With no shortcut
 * there is no column to hold, so an unchecked row gives the slot back to its label.
 */
function MenuChoiceTrailing({ indicator, shortcut }: MenuChoiceTrailingProps) {
  return (
    <span
      className={cn(
        "ml-auto flex shrink-0 items-center gap-2",
        shortcut ? "pl-4" : "group-data-unchecked/choice:hidden",
      )}
    >
      <span
        aria-hidden
        className="flex size-4 items-center justify-center text-muted-foreground [&_svg]:size-4"
      >
        {indicator}
      </span>
      {shortcut}
    </span>
  )
}

function MenuContent({
  className,
  sideOffset = POPUP_SIDE_OFFSET,
  align,
  side,
  ...props
}: MenuPrimitive.Popup.Props &
  Pick<MenuPrimitive.Positioner.Props, "align" | "side" | "sideOffset">) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        side={side}
        className="isolate z-50"
      >
        <MenuPrimitive.Popup
          className={cn(
            popupSurfaceClasses,
            "min-w-40 flex flex-col p-1 outline-none",
            popoverAnimationClasses,
            className,
          )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  )
}

function MenuItem({
  className,
  inset,
  danger,
  ...props
}: MenuPrimitive.Item.Props & {
  inset?: boolean
  /** An item that deletes or gives something away, set in the danger tone. */
  danger?: boolean
}) {
  return (
    <MenuPrimitive.Item
      className={cn(
        popupItemClasses,
        "relative m-0 gap-2 px-2 pointer-coarse:min-h-10 [&>svg]:size-4 [&>svg]:shrink-0",
        inset && "pl-8",
        danger &&
          "text-danger-foreground focus:text-danger-foreground data-highlighted:text-danger-foreground",
        className,
      )}
      {...props}
    />
  )
}

interface ReasonMenuItemProps extends ComponentProps<typeof MenuItem> {
  /** Why the item is disabled; absent when it works. */
  reason?: string
}

/** A menu item that stays in the menu when it cannot run, disabled, with the reason above it. */
function ReasonMenuItem({ reason, disabled = false, ...props }: ReasonMenuItemProps) {
  return (
    <MenuReason reason={reason}>
      <MenuItem {...props} disabled={disabled || !!reason} />
    </MenuReason>
  )
}

function MenuCheckboxItem({
  className,
  children,
  checked,
  shortcut,
  ...props
}: MenuPrimitive.CheckboxItem.Props & {
  /** A `MenuShortcut` for the item, drawn after the check slot. */
  shortcut?: ReactNode
}) {
  return (
    <MenuPrimitive.CheckboxItem
      className={cn(
        popupItemClasses,
        "group/choice gap-2 px-2 pointer-coarse:min-h-10 data-checked:font-medium data-checked:text-foreground",
        className,
      )}
      checked={checked}
      {...props}
    >
      {children}
      <MenuChoiceTrailing
        indicator={
          <MenuPrimitive.CheckboxItemIndicator>
            <CheckIcon />
          </MenuPrimitive.CheckboxItemIndicator>
        }
        shortcut={shortcut}
      />
    </MenuPrimitive.CheckboxItem>
  )
}

function MenuRadioItem({
  className,
  children,
  shortcut,
  ...props
}: MenuPrimitive.RadioItem.Props & {
  /** A `MenuShortcut` for the item, drawn after the check slot. */
  shortcut?: ReactNode
}) {
  return (
    <MenuPrimitive.RadioItem
      className={cn(
        popupItemClasses,
        "group/choice gap-2 px-2 pointer-coarse:min-h-10 data-checked:font-medium data-checked:text-foreground",
        className,
      )}
      {...props}
    >
      {children}
      <MenuChoiceTrailing
        indicator={
          <MenuPrimitive.RadioItemIndicator>
            <CheckIcon />
          </MenuPrimitive.RadioItemIndicator>
        }
        shortcut={shortcut}
      />
    </MenuPrimitive.RadioItem>
  )
}

interface MenuGroupHeaderProps {
  /** The group's heading, drawn as its `MenuGroupLabel`. */
  label: ReactNode
  /** An icon-only `MenuItem` at the heading's end, the group's own action. */
  action?: ReactNode
}

/**
 * A section's heading, uppercase like a nav label so it reads above any group label inside it,
 * with an optional action beside it, such as a plus that adds to the section. The action is a
 * real menu item, so arrow keys reach it; the label stays text alone.
 */
function MenuGroupHeader({ label, action }: MenuGroupHeaderProps) {
  return (
    <div className="flex items-center gap-1 pr-1">
      <MenuGroupLabel className="flex-1 uppercase tracking-wide">{label}</MenuGroupLabel>
      {action}
    </div>
  )
}

function MenuGroupLabel({
  className,
  inset,
  ...props
}: MenuPrimitive.GroupLabel.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.GroupLabel
      className={cn(popupGroupLabelClasses, inset && "pl-8", className)}
      {...props}
    />
  )
}

function MenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return <MenuPrimitive.Separator className={cn(popupSeparatorClasses, className)} {...props} />
}

function MenuShortcut({ className, ...props }: ComponentProps<typeof Kbd>) {
  return <Kbd className={cn("ml-auto pointer-coarse:hidden", className)} {...props} />
}

export {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuGroupHeader,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
  ReasonMenuItem,
}
