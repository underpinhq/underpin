"use client"

import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import type { ComponentProps } from "react"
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
import { Kbd } from "./kbd"

const Menu = MenuPrimitive.Root
const MenuTrigger = MenuPrimitive.Trigger
const MenuGroup = MenuPrimitive.Group
const MenuRadioGroup = MenuPrimitive.RadioGroup

/**
 * The leading gutter slot for a checkbox/radio indicator. Items that show it pad `pl-8` so the
 * label lines up and the trailing edge is free for a shortcut badge.
 */
const menuIndicatorClasses =
  "absolute left-2 flex size-4 items-center justify-center [&>svg]:size-4"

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
  ...props
}: MenuPrimitive.Item.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.Item
      className={cn(
        popupItemClasses,
        "relative m-0 gap-2 px-2 pointer-coarse:min-h-10 [&>svg]:size-4 [&>svg]:shrink-0",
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
      className={cn(popupItemClasses, "relative pl-8 pr-2 pointer-coarse:min-h-10", className)}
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
        popupItemClasses,
        // The gap is the floor between a label and a trailing shortcut, which `ml-auto` on
        // the shortcut would otherwise let touch on the widest row of a content-sized menu.
        "relative gap-6 pl-8 pr-2 pointer-coarse:min-h-10 data-checked:font-medium data-checked:text-foreground",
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
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
}
