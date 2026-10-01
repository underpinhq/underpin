"use client"

import { Fragment, useState, type ReactElement, type ReactNode } from "react"
import { CheckIcon } from "../lib/icons"
import { useBelowSm } from "../lib/media"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { Dialog, DialogContent, DialogHeader, DialogTrigger } from "./dialog"
import { DisabledReason, MenuReason } from "./disabled-reason"
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "./menu"
import { ShortcutKeys } from "./shortcut-keys"

export interface ResponsiveMenuItem {
  label: ReactNode
  onClick: () => void
  selected?: boolean

  /**
   * The shortcut that picks this item, as a key string (`d`, `shift+p`); shown as a badge on
   * the desktop menu only, spelled the way the reference dialog spells it.
   */
  shortcut?: string
  disabled?: boolean

  /** Why the item cannot run; disables it and shows the reason above it. */
  reason?: string
}

/** A run of items under a heading, for a menu that holds more than one choice. */
export interface ResponsiveMenuGroup {
  label?: ReactNode
  items: ResponsiveMenuItem[]
}

/** A group as the menu takes it: a bare list of items, or items under a heading. */
type ResponsiveMenuGroupInput = ResponsiveMenuItem[] | ResponsiveMenuGroup

function toGroup(group: ResponsiveMenuGroupInput): ResponsiveMenuGroup {
  return Array.isArray(group) ? { items: group } : group
}

function isItemDisabled(item: ResponsiveMenuItem) {
  return item.disabled === true || !!item.reason
}

export interface ResponsiveMenuProps {
  /** The trigger element, e.g. a secondary Button; rendered via Base UI `render` in both modes. */
  trigger: ReactElement

  /** The trigger's label (children of the trigger). */
  children?: ReactNode

  /** Sheet title under `sm`; the desktop menu has none. */
  title: ReactNode

  /** Items in groups; groups are divided by a separator (menu) or a hairline (sheet). */
  groups: ResponsiveMenuGroupInput[]

  /** A muted note under the last group, such as what the choices apply to. */
  footer?: ReactNode
  align?: "start" | "center" | "end"

  /** `MenuContent` className on desktop. */
  className?: string
}

export interface ResponsiveMenuGroupsProps {
  groups: ResponsiveMenuGroupInput[]
}

/**
 * The desktop menu's rows. Each group is its own radio group, so every group checks its own
 * selected row and reads as its own `menuitemradio` set, not just a glyph. A radio value is
 * the item's index within its group; a group with nothing selected holds `-1`, which matches
 * no row and keeps the group controlled.
 */
export function ResponsiveMenuGroups({ groups }: ResponsiveMenuGroupsProps) {
  return groups.map(toGroup).map(({ label, items }, index) => (
    <Fragment key={index}>
      {index > 0 && <MenuSeparator />}

      <MenuRadioGroup value={items.findIndex(item => item.selected)}>
        {label && <MenuGroupLabel>{label}</MenuGroupLabel>}
        {items.map((item, itemIndex) => (
          <MenuReason key={itemIndex} reason={item.reason}>
            <MenuRadioItem
              value={itemIndex}
              closeOnClick
              disabled={isItemDisabled(item)}
              shortcut={
                item.shortcut && (
                  <ShortcutKeys keys={item.shortcut} className="pointer-coarse:hidden" />
                )
              }
              onClick={item.onClick}
            >
              {item.label}
            </MenuRadioItem>
          </MenuReason>
        ))}
      </MenuRadioGroup>
    </Fragment>
  ))
}

/**
 * One list of choices in the two shapes each viewport wants: a dropdown menu on desktop, the
 * phone-native bottom sheet under `sm`. A dropdown of many rows with shortcut badges is a
 * desktop shape; the same presets read better on a phone as full-width rows with no shortcuts.
 * Items are data so both renderings stay in step by construction.
 */
export function ResponsiveMenu({
  trigger,
  children,
  title,
  groups,
  footer,
  align,
  className,
}: ResponsiveMenuProps) {
  const [open, setOpen] = useState(false)
  const isPhone = useBelowSm()

  if (isPhone) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={trigger}>{children}</DialogTrigger>

        <DialogContent size="sm">
          <DialogHeader title={title} bordered />

          <div className="min-h-0 overflow-y-auto">
            {groups.map(toGroup).map(({ label, items }, index) => (
              // The group's inset plus the row's own puts every label on the header's 24px edge.
              <div key={index} className={cn("flex flex-col px-3 py-2", index > 0 && "border-t")}>
                {label && <p className="px-3 py-1 text-muted-foreground text-xs">{label}</p>}
                {items.map((item, itemIndex) => (
                  <DisabledReason key={itemIndex} reason={item.reason}>
                    <Button
                      variant="ghost"
                      className={cn("w-full justify-start", item.selected && "text-foreground")}
                      disabled={isItemDisabled(item)}
                      aria-current={item.selected ? true : undefined}
                      // The check ends the row, as on desktop, so the labels keep the button's
                      // own inset.
                      suffix={item.selected && <CheckIcon className="text-muted-foreground" />}
                      onClick={() => {
                        setOpen(false)
                        item.onClick()
                      }}
                    >
                      {item.label}
                    </Button>
                  </DisabledReason>
                ))}
              </div>
            ))}
            {footer && <p className="border-t px-6 py-4 text-muted-foreground text-xs">{footer}</p>}
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    // Not modal: a dropdown on a dashboard should not lock the page's scrollbar away.
    <Menu modal={false}>
      <MenuTrigger render={trigger}>{children}</MenuTrigger>

      {/* As wide as the trigger it hangs off (Base UI measures the anchor for us), and wider
          only if a row needs it: a fixed width leaves dead space to the right of every label,
          and a wide gulf between a label and its shortcut. */}
      <MenuContent
        align={align}
        className={cn("min-w-[max(10rem,var(--anchor-width))]", className)}
      >
        <ResponsiveMenuGroups groups={groups} />

        {footer && (
          <>
            <MenuSeparator />
            <p className="max-w-60 px-2 py-1.5 text-muted-foreground text-xs">{footer}</p>
          </>
        )}
      </MenuContent>
    </Menu>
  )
}
