"use client"

import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import type { ComponentProps } from "react"
import { controlTextClasses, eyebrowClasses, popoverAnimationClasses } from "../lib/classes"
import { CheckIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { Kbd } from "./kbd"

const Menu = MenuPrimitive.Root
const MenuTrigger = MenuPrimitive.Trigger
const MenuGroup = MenuPrimitive.Group
const MenuRadioGroup = MenuPrimitive.RadioGroup

/**
 * One row of any menu. Items read in the secondary text colour so the checked row of a radio
 * group (foreground + medium) is the darkest, heaviest line in the list; the check sits in a
 * fixed leading gutter (`pl-8`), as in Select and native menus, so the trailing edge is free
 * for a shortcut badge.
 */
const menuItemClasses = `relative flex cursor-pointer select-none items-center rounded-sm py-1.5 pointer-coarse:min-h-10 ${controlTextClasses} text-secondary-foreground outline-hidden focus:bg-accent focus:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50`

/** The leading gutter slot for a checkbox/radio indicator. */
const menuIndicatorClasses =
  "absolute left-2 flex size-4 items-center justify-center [&>svg]:size-4"

function MenuContent({
  className,
  sideOffset = 4,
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
            "min-w-40 flex flex-col rounded-md border bg-popover p-1 text-popover-foreground shadow-sm outline-none backdrop-blur-xs",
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
  ...props
}: MenuPrimitive.Item.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.Item
      className={cn(
        menuItemClasses,
        "m-0 gap-2 px-2 [&>svg]:size-4 [&>svg]:shrink-0",
        inset && "pl-8",
        className,
      )}
      {...props}
    />
  )
}

function MenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: MenuPrimitive.CheckboxItem.Props) {
  return (
    <MenuPrimitive.CheckboxItem
      className={cn(menuItemClasses, "pl-8 pr-2", className)}
      checked={checked}
      {...props}
    >
      <span className={menuIndicatorClasses}>
        <MenuPrimitive.CheckboxItemIndicator>
          <CheckIcon />
        </MenuPrimitive.CheckboxItemIndicator>
      </span>
      {children}
    </MenuPrimitive.CheckboxItem>
  )
}

function MenuRadioItem({ className, children, ...props }: MenuPrimitive.RadioItem.Props) {
  return (
    <MenuPrimitive.RadioItem
      className={cn(
        menuItemClasses,
        // The gap is the floor between a label and a trailing shortcut, which `ml-auto` on
        // the shortcut would otherwise let touch on the widest row of a content-sized menu.
        "gap-6 pl-8 pr-2 data-checked:font-medium data-checked:text-foreground",
        className,
      )}
      {...props}
    >
      <span className={menuIndicatorClasses}>
        <MenuPrimitive.RadioItemIndicator>
          <CheckIcon />
        </MenuPrimitive.RadioItemIndicator>
      </span>
      {children}
    </MenuPrimitive.RadioItem>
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
      className={cn("px-2 pt-1.5 pb-1", eyebrowClasses, inset && "pl-8", className)}
      {...props}
    />
  )
}

function MenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />
  )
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
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
}
