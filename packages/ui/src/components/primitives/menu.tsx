"use client"

import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import type { ComponentProps, ReactNode } from "react"
import {
  POPUP_SIDE_OFFSET,
  popoverAnimationClasses,
  popupBackdropClasses,
  popupGroupLabelClasses,
  popupItemClasses,
  popupSeparatorClasses,
  popupSurfaceClasses,
} from "../../lib/classes"
import { CheckIcon, MoreIcon } from "../../lib/icons"
import { mergeClassName } from "../../lib/merge-class-name"
import {
  SEGMENTED_INDICATOR_BOX,
  SEGMENTED_UNMEASURED_KEY,
  segmentedVariants,
  useSegmentedIndicator,
} from "../../lib/segmented"
import { findShortcutRow, toHotkey } from "../../lib/shortcuts"
import { cn } from "../../lib/variants"
import { Button } from "./button"
import { useDisabledReason } from "./disabled-reason"
import { Kbd } from "./kbd"
import { Tooltip } from "./tooltip"

/**
 * Opens a nonmodal menu. The page can scroll and clicking another control closes the menu and
 * activates that control.
 */
function Menu<Payload>(props: MenuPrimitive.Root.Props<Payload>) {
  return <MenuPrimitive.Root modal={false} {...props} />
}

const MenuTrigger = MenuPrimitive.Trigger
const MenuGroup = MenuPrimitive.Group
const MenuRadioGroup = MenuPrimitive.RadioGroup

interface MenuChoiceTrailingProps {
  indicator: ReactNode
  shortcut?: ReactNode
}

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
        className="flex size-4 items-center justify-center text-ink-muted group-data-unchecked/choice:hidden [&_svg]:size-4"
      >
        {indicator}
      </span>
      {shortcut}
    </span>
  )
}

const DISABLED_ROW_SELECTOR = '[data-disabled],[aria-disabled="true"]'

interface MenuContentProps
  extends
    MenuPrimitive.Popup.Props,
    Pick<MenuPrimitive.Positioner.Props, "align" | "side" | "sideOffset"> {
  /** Accessible name for the popup. */
  label?: string
}

/** Positions the menu beside its trigger at every screen size. */
function MenuContent({
  className,
  sideOffset = POPUP_SIDE_OFFSET,
  align,
  side,
  label,
  children,
  onKeyDownCapture,
  ...props
}: MenuContentProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Backdrop className={popupBackdropClasses} />
      <MenuPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        side={side}
        className="isolate z-50"
      >
        <MenuPrimitive.Popup
          aria-label={label}
          // Match the trigger width unless a longer label needs more room.
          className={mergeClassName(
            className,
            popupSurfaceClasses,
            "flex max-h-(--available-height) min-w-[max(10rem,var(--anchor-width))] flex-col overflow-y-auto overscroll-contain p-1 outline-none",
            popoverAnimationClasses,
          )}
          // Handle shortcuts before typeahead interprets them as the start of a label.
          onKeyDownCapture={event => {
            onKeyDownCapture?.(event)
            const row = findShortcutRow(event.currentTarget, event)
            if (!row) return
            event.preventDefault()
            event.stopPropagation()
            if (!row.matches(DISABLED_ROW_SELECTOR)) row.click()
          }}
          {...props}
        >
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  )
}

interface MenuItemProps extends MenuPrimitive.Item.Props {
  inset?: boolean
  /** Marks a destructive action. */
  danger?: boolean
  /** Prevents activation but keeps the item reachable by arrow keys so users can hear the reason. */
  disabledReason?: string
}

function MenuItem({
  className,
  inset,
  danger,
  disabled,
  disabledReason,
  onPointerUp,
  children,
  ...props
}: MenuItemProps) {
  const reason = useDisabledReason(disabledReason, props["aria-describedby"])

  return (
    <Tooltip id={reason.triggerId} tooltip={disabledReason} side="left">
      <MenuPrimitive.Item
        // Merge the caller's description and pointer handler with the disabled reason.
        {...props}
        disabled={disabled === true || !!disabledReason}
        aria-describedby={reason.describedBy}
        onPointerUp={event => {
          onPointerUp?.(event)
          reason.onPointerUp(event)
        }}
        className={mergeClassName(
          className,
          popupItemClasses,
          "relative m-0 gap-2 px-2 [&>svg]:size-4 [&>svg]:shrink-0",
          inset && "pl-8",
          danger && "text-danger-ink focus:text-danger-ink data-highlighted:text-danger-ink",
        )}
      >
        {children}
        {reason.reasonText}
      </MenuPrimitive.Item>
    </Tooltip>
  )
}

function MenuCheckboxItem({
  className,
  children,
  checked,
  shortcut,
  ...props
}: MenuPrimitive.CheckboxItem.Props & {
  /** A `MenuShortcut` after the check mark. */
  shortcut?: ReactNode
}) {
  return (
    <MenuPrimitive.CheckboxItem
      className={mergeClassName(
        className,
        popupItemClasses,
        "group/choice gap-2 px-2 data-checked:text-ink",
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
  /** A `MenuShortcut` after the check mark. */
  shortcut?: ReactNode
}) {
  return (
    <MenuPrimitive.RadioItem
      className={mergeClassName(
        className,
        popupItemClasses,
        "group/choice gap-2 px-2 data-checked:text-ink",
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

const SEGMENTED = segmentedVariants({ size: "xs" })

/** Groups radio options in one row. Arrow keys move between options with the rest of the menu. */
function MenuSegmentedGroup({ className, children, ...props }: MenuPrimitive.RadioGroup.Props) {
  const ref = useSegmentedIndicator(props.value)

  return (
    <MenuPrimitive.RadioGroup
      ref={ref}
      className={mergeClassName(className, SEGMENTED.root(), SEGMENTED_UNMEASURED_KEY)}
      {...props}
    >
      <span aria-hidden className={SEGMENTED.indicator({ className: SEGMENTED_INDICATOR_BOX })} />
      {children}
    </MenuPrimitive.RadioGroup>
  )
}

/** Selects an option without closing the menu. */
function MenuSegmentedItem({ className, ...props }: MenuPrimitive.RadioItem.Props) {
  return (
    <MenuPrimitive.RadioItem
      className={mergeClassName(
        className,
        SEGMENTED.item(),
        "cursor-pointer select-none data-checked:text-ink data-highlighted:text-ink",
      )}
      {...props}
    />
  )
}

interface MenuGroupHeaderProps {
  label: ReactNode
  /** An icon-only `MenuItem` beside the heading. */
  action?: ReactNode
}

/** Labels a section of menu groups and optionally adds an action. */
function MenuGroupHeader({ label, action }: MenuGroupHeaderProps) {
  return (
    <div className="flex items-center gap-1 pr-1">
      <MenuGroupLabel className="flex-1 text-ink-secondary">{label}</MenuGroupLabel>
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
      className={mergeClassName(className, popupGroupLabelClasses, inset && "pl-8")}
      {...props}
    />
  )
}

function MenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      className={mergeClassName(className, popupSeparatorClasses)}
      {...props}
    />
  )
}

/** Adds a note below the menu items. Long notes wrap within the menu. */
function MenuNote({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("max-w-60 px-2 py-1.5 text-ink-muted text-xs", className)} {...props} />
}

/** Displays a shortcut. Pass a string as the child to activate the item with that key. */
function MenuShortcut({ className, children, ...props }: ComponentProps<typeof Kbd>) {
  return (
    <Kbd
      data-shortcut={typeof children === "string" ? toHotkey(children) : undefined}
      variant="plain"
      className={cn("ml-auto pointer-coarse:hidden", className)}
      {...props}
    >
      {children}
    </Kbd>
  )
}

interface ActionsMenuProps {
  /** Accessible name for both the menu and its trigger. */
  label: string
  /** Use `row` for a list or card and `page` for a page header. */
  placement?: "row" | "page"
  /** Applies to the trigger. */
  className?: string
  children: ReactNode
}

/** Groups secondary actions in a menu aligned to the end of its trigger. */
function ActionsMenu({ label, placement = "row", className, children }: ActionsMenuProps) {
  const trigger =
    placement === "row" ? (
      <Button
        aria-label={label}
        variant="ghost"
        size="sm"
        prefix={<MoreIcon />}
        className={cn("text-ink-muted pointer-coarse:size-10", className)}
      />
    ) : (
      <Button aria-label={label} variant="secondary" prefix={<MoreIcon />} className={className} />
    )

  return (
    <Menu>
      <MenuTrigger render={trigger} />
      <MenuContent label={label} align="end">
        {children}
      </MenuContent>
    </Menu>
  )
}

export {
  ActionsMenu,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuGroupHeader,
  MenuGroupLabel,
  MenuNote,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSegmentedGroup,
  MenuSegmentedItem,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
}
