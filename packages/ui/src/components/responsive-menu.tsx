"use client"

import { Fragment, useState, type ReactElement, type ReactNode } from "react"
import { CheckIcon } from "../lib/icons"
import { useBelowSm } from "../lib/media"
import { ShortcutKeys } from "../lib/shortcuts"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { Dialog, DialogContent, DialogHeader, DialogTrigger } from "./dialog"
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "./menu"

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

/** Items are positional, so a radio value is the item's coordinates. */
function key(groupIndex: number, itemIndex: number) {
  return `${groupIndex}-${itemIndex}`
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

  const selected = groups.flatMap((group, groupIndex) =>
    group.flatMap((item, itemIndex) => (item.selected ? key(groupIndex, itemIndex) : [])),
  )

  if (isPhone) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={trigger}>{children}</DialogTrigger>

        <DialogContent size="sm" flush>
          <DialogHeader title={title} bordered />

          <div className="min-h-0 overflow-y-auto">
            {groups.map((group, index) => (
              <div key={index} className={cn("flex flex-col p-2", index > 0 && "border-t")}>
                {group.map((item, itemIndex) => (
                  <Button
                    key={itemIndex}
                    variant="ghost"
                    className={cn("w-full justify-start", item.selected && "text-foreground")}
                    disabled={item.disabled}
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
        {/* Radio items give the selected row real `menuitemradio` semantics, not just a glyph. */}
        <MenuRadioGroup value={selected[0]}>
          {groups.map((group, index) => (
            <Fragment key={index}>
              {index > 0 && <MenuSeparator />}

              <MenuGroup>
                {group.map((item, itemIndex) => (
                  <MenuRadioItem
                    key={itemIndex}
                    value={key(index, itemIndex)}
                    closeOnClick
                    disabled={item.disabled}
                    onClick={item.onClick}
                  >
                    {item.label}
                    {item.shortcut && (
                      <ShortcutKeys
                        keys={item.shortcut}
                        className="ml-auto pointer-coarse:hidden"
                      />
                    )}
                  </MenuRadioItem>
                ))}
              </MenuGroup>
            </Fragment>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  )
}
