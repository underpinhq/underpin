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

export interface ResponsiveMenuProps {
  /** The trigger element, e.g. a secondary Button; rendered via Base UI `render` in both modes. */
  trigger: ReactElement

  /** The trigger's label (children of the trigger). */
  children?: ReactNode

  /** Sheet title under `sm`; the desktop menu has none. */
  title: ReactNode

  /** Items in groups; groups are divided by a separator (menu) or a hairline (sheet). */
  groups: ResponsiveMenuItem[][]
  align?: "start" | "center" | "end"

  /** `MenuContent` className on desktop. */
  className?: string
}

export interface ResponsiveMenuGroupsProps {
  groups: ResponsiveMenuItem[][]
}

/**
 * The desktop menu's rows. Each group is its own radio group, so every group checks its own
 * selected row and reads as its own `menuitemradio` set, not just a glyph. A radio value is
 * the item's index within its group; a group with nothing selected holds `-1`, which matches
 * no row and keeps the group controlled.
 */
export function ResponsiveMenuGroups({ groups }: ResponsiveMenuGroupsProps) {
  return groups.map((group, index) => (
    <Fragment key={index}>
      {index > 0 && <MenuSeparator />}

      <MenuRadioGroup value={group.findIndex(item => item.selected)}>
        {group.map((item, itemIndex) => (
          <MenuReason key={itemIndex} reason={item.reason}>
            <MenuRadioItem
              value={itemIndex}
              closeOnClick
              disabled={item.disabled || !!item.reason}
              onClick={item.onClick}
            >
              {item.label}
              {item.shortcut && (
                <ShortcutKeys keys={item.shortcut} className="ml-auto pointer-coarse:hidden" />
              )}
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
            {groups.map((group, index) => (
              <div key={index} className={cn("flex flex-col p-2", index > 0 && "border-t")}>
                {group.map((item, itemIndex) => (
                  <DisabledReason key={itemIndex} reason={item.reason}>
                    <Button
                      variant="ghost"
                      className={cn("w-full justify-start", item.selected && "text-foreground")}
                      disabled={item.disabled || !!item.reason}
                      aria-current={item.selected || undefined}
                      // The check leads, as on desktop, and is always rendered (invisible when
                      // unselected) so every label starts on the same column.
                      prefix={<CheckIcon className={cn(!item.selected && "invisible")} />}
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
      </MenuContent>
    </Menu>
  )
}
