"use client"

import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import {
  type ComponentProps,
  createContext,
  type CSSProperties,
  type ReactNode,
  use,
  useId,
} from "react"
import { formatIdList } from "../lib/aria"
import {
  POPUP_SIDE_OFFSET,
  popoverAnimationClasses,
  popupBackdropClasses,
  popupGroupLabelClasses,
  popupItemClasses,
  popupSeparatorClasses,
  popupSurfaceClasses,
} from "../lib/classes"
import { CheckIcon } from "../lib/icons"
import { usePopupSheet } from "../lib/media"
import { cn } from "../lib/variants"
import { Kbd } from "./kbd"
import { showTooltip, Tooltip } from "./tooltip"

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

/**
 * Whether this menu is open as the phone bottom sheet. `MenuContent` decides it as the menu
 * opens and holds it until the menu closes; parts inside read it to pick their own shape.
 */
const MenuSheetContext = createContext(false)

/**
 * The sheet pins the positioner to the bottom edge, full width. Base UI merges a `style` prop
 * over its own, so these longhands win over the coordinates it computes from the trigger.
 */
const SHEET_POSITION: CSSProperties = {
  position: "fixed",
  top: "auto",
  right: 0,
  bottom: 0,
  left: 0,
  transform: "none",
}

/**
 * The sheet's motion: it rises from below the edge on the dialog sheet's curve and leaves the
 * same way, a transition rather than a keyframe so a close mid-way turns it around in place.
 */
const sheetMotionClasses = [
  "transition-[translate,opacity] duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)]",
  "data-ending-style:duration-[400ms]",
]

const sheetPopupClasses = [
  // After the caller's classes, so a width or radius meant for the dropdown gives way.
  "max-h-[calc(100dvh-3rem)] w-full max-w-none min-w-0 overflow-y-auto overscroll-contain",
  "rounded-t-xl rounded-b-none bg-card shadow-modal",
  // Room past the home indicator under the last row.
  "p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]",
  ...sheetMotionClasses,
  "data-starting-style:translate-y-full data-ending-style:translate-y-full",
]

const sheetBackdropClasses = [
  popupBackdropClasses,
  "bg-scrim",
  ...sheetMotionClasses,
  "data-starting-style:opacity-0 data-ending-style:opacity-0",
]

interface MenuContentProps
  extends
    MenuPrimitive.Popup.Props,
    Pick<MenuPrimitive.Positioner.Props, "align" | "side" | "sideOffset"> {
  /**
   * Names the menu: the popup's accessible name, and the heading of the sheet on a phone, which
   * opens away from its trigger and has to say what it chooses. The dropdown shows none.
   */
  label?: string
}

/**
 * The menu in the shape the viewport had when it opened: a dropdown hanging off its trigger,
 * or under `sm` a bottom sheet over a scrim, with the same rows in both. It mounts inside the
 * portal, so the shape is read as the menu opens and held until it has closed.
 */
function MenuSurface({
  className,
  sideOffset = POPUP_SIDE_OFFSET,
  align,
  side,
  label,
  children,
  ...props
}: MenuContentProps) {
  const sheet = usePopupSheet()

  if (sheet) {
    return (
      <MenuSheetContext value>
        <MenuPrimitive.Backdrop className={cn(sheetBackdropClasses)} />

        <MenuPrimitive.Positioner style={SHEET_POSITION} className="isolate z-50">
          <MenuPrimitive.Popup
            aria-label={label}
            className={cn(
              popupSurfaceClasses,
              "flex flex-col outline-none",
              className,
              sheetPopupClasses,
            )}
            {...props}
          >
            {label && <p className="px-2 pt-1 pb-2 font-medium text-sm">{label}</p>}
            {children}
          </MenuPrimitive.Popup>
        </MenuPrimitive.Positioner>
      </MenuSheetContext>
    )
  }

  return (
    <>
      <MenuPrimitive.Backdrop className={popupBackdropClasses} />
      <MenuPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        side={side}
        className="isolate z-50"
      >
        <MenuPrimitive.Popup
          aria-label={label}
          // As wide as the trigger it hangs off, and wider only if a row needs it: a fixed width
          // leaves dead space after every label and a gulf between a label and its shortcut.
          className={cn(
            popupSurfaceClasses,
            "flex min-w-[max(10rem,var(--anchor-width))] flex-col p-1 outline-none",
            popoverAnimationClasses,
            className,
          )}
          {...props}
        >
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </>
  )
}

function MenuContent(props: MenuContentProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuSurface {...props} />
    </MenuPrimitive.Portal>
  )
}

interface MenuItemProps extends MenuPrimitive.Item.Props {
  inset?: boolean
  /** An item that deletes or gives something away, set in the danger tone. */
  danger?: boolean
  /**
   * Why the item cannot run. It stays in the menu, disabled but reachable with the arrow keys,
   * and the reason is read with it and shown in a tooltip, which a tap opens too.
   */
  disabledReason?: string
}

function MenuItem({
  className,
  inset,
  danger,
  disabled,
  disabledReason,
  children,
  ...props
}: MenuItemProps) {
  const sheet = use(MenuSheetContext)
  const reasonId = useId()
  const triggerId = `${reasonId}-trigger`

  return (
    // Beside the dropdown; above the row in the sheet, which spans the screen.
    <Tooltip id={triggerId} tooltip={disabledReason} side={sheet ? "top" : "left"}>
      <MenuPrimitive.Item
        disabled={disabled === true || !!disabledReason}
        aria-describedby={formatIdList(props["aria-describedby"], !!disabledReason && reasonId)}
        // A disabled row runs no click, so a tap opens the reason on its lift.
        onPointerUp={event =>
          disabledReason && event.pointerType !== "mouse" && showTooltip(triggerId)
        }
        className={cn(
          popupItemClasses,
          "relative m-0 gap-2 px-2 pointer-coarse:min-h-10 [&>svg]:size-4 [&>svg]:shrink-0",
          inset && "pl-8",
          danger &&
            "text-danger-foreground focus:text-danger-foreground data-highlighted:text-danger-foreground",
          className,
        )}
        {...props}
      >
        {children}

        {disabledReason && (
          <span id={reasonId} hidden>
            {disabledReason}
          </span>
        )}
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

/**
 * A muted note under a menu's rows, such as what its choices apply to. Capped in the dropdown
 * so a long note wraps instead of widening the menu; the sheet already spans the screen.
 */
function MenuNote({ className, ...props }: ComponentProps<"p">) {
  const sheet = use(MenuSheetContext)

  return (
    <p
      className={cn("px-2 py-1.5 text-muted-foreground text-xs", !sheet && "max-w-60", className)}
      {...props}
    />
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
  MenuGroupHeader,
  MenuGroupLabel,
  MenuNote,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
}
