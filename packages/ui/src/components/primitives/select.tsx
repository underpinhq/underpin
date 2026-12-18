"use client"

import { Select as SelectPrimitive } from "@base-ui/react/select"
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
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, ChevronsUpDownIcon } from "../../lib/icons"
import { mergeClassName } from "../../lib/merge-class-name"
import { variants, type VariantProps } from "../../lib/variants"
import { useDisabledReason } from "./disabled-reason"
import { inputVariants } from "./input"
import { Tooltip } from "./tooltip"

/** Lets users choose one or more options from a list. */
function Select<Value, Multiple extends boolean | undefined = false>(
  props: SelectPrimitive.Root.Props<Value, Multiple>,
) {
  return <SelectPrimitive.Root modal={false} {...props} />
}

const SelectGroup = SelectPrimitive.Group
const SelectValue = SelectPrimitive.Value

function SelectTrigger({
  children,
  className,
  interactive = true,
  size,
  ...props
}: SelectPrimitive.Trigger.Props & VariantProps<typeof inputVariants>) {
  return (
    <SelectPrimitive.Trigger
      className={mergeClassName(
        className,
        inputVariants({ interactive, size }),
        "flex items-center justify-between",
        "data-popup-open:border-edge-solid data-popup-open:bg-fill-subtle",
      )}
      {...props}
    >
      <span className="truncate">{children}</span>

      <SelectPrimitive.Icon
        render={<ChevronsUpDownIcon className="ml-1 size-3.5 shrink-0 text-ink-muted" />}
      />
    </SelectPrimitive.Trigger>
  )
}

function SelectScrollUpButton({ className, ...props }: SelectPrimitive.ScrollUpArrow.Props) {
  return (
    <SelectPrimitive.ScrollUpArrow
      className={mergeClassName(className, "flex cursor-pointer items-center justify-center py-1")}
      {...props}
    >
      <ChevronUpIcon />
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton({ className, ...props }: SelectPrimitive.ScrollDownArrow.Props) {
  return (
    <SelectPrimitive.ScrollDownArrow
      className={mergeClassName(className, "flex cursor-pointer items-center justify-center py-1")}
      {...props}
    >
      <ChevronDownIcon />
    </SelectPrimitive.ScrollDownArrow>
  )
}

const selectScrollButtonVariants = variants({
  base: "absolute inset-x-0 z-10 bg-overlay animate-in fade-in-0 duration-150 ease-out",
  variants: {
    position: {
      top: "top-0 mask-b-from-0",
      bottom: "bottom-0 mask-t-from-0",
    },
  },
})

type ListName = Pick<ComponentProps<"div">, "aria-label" | "aria-labelledby">

// Before `aria-controls` appears, Base UI 1.9 derives the list ID by appending `-list` to the root
// ID.
function readTriggerName(id: string): ListName {
  const trigger =
    document.querySelector(`[aria-controls="${CSS.escape(id)}"]`) ??
    document.getElementById(id.replace(/-list$/, ""))
  if (!(trigger instanceof HTMLElement)) return {}

  const labelledBy = trigger.getAttribute("aria-labelledby")
  if (labelledBy) return { "aria-labelledby": labelledBy }
  const label = trigger.getAttribute("aria-label")
  if (label) return { "aria-label": label }
  const labels = trigger instanceof HTMLButtonElement ? [...(trigger.labels ?? [])] : []
  const labelIds = labels.map(element => element.id).filter(Boolean)
  return labelIds.length ? { "aria-labelledby": labelIds.join(" ") } : {}
}

// Base UI 1.9 leaves the listbox unnamed. Its trigger is mounted by the time the list opens, so
// reuse the trigger’s accessible name.
function NamedList(props: ComponentProps<"div">) {
  return <div {...props} {...(props.id && readTriggerName(props.id))} />
}

function SelectContent({
  className,
  children,
  align,
  side,
  sideOffset = POPUP_SIDE_OFFSET,
  alignItemWithTrigger = false,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    "align" | "side" | "sideOffset" | "alignItemWithTrigger"
  >) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Backdrop className={popupBackdropClasses} />
      <SelectPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        side={side}
        alignItemWithTrigger={alignItemWithTrigger}
        className="isolate z-50"
      >
        <SelectPrimitive.Popup
          className={mergeClassName(
            className,
            popupSurfaceClasses,
            "relative z-50 isolate max-h-(--available-height) min-w-(--anchor-width) overflow-hidden outline-none",
            !alignItemWithTrigger && popoverAnimationClasses,
          )}
          {...props}
        >
          <SelectScrollUpButton className={selectScrollButtonVariants({ position: "top" })} />
          <SelectPrimitive.List
            render={<NamedList />}
            className="max-h-(--available-height) overflow-y-auto overscroll-contain p-1"
          >
            {children}
          </SelectPrimitive.List>
          <SelectScrollDownButton className={selectScrollButtonVariants({ position: "bottom" })} />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      className={mergeClassName(className, popupGroupLabelClasses)}
      {...props}
    />
  )
}

interface SelectItemProps extends Omit<SelectPrimitive.Item.Props, "prefix"> {
  prefix?: ReactNode
  /**
   * Explains a disabled option in a tooltip and to screen readers. Arrow keys can still reach it.
   */
  disabledReason?: string
}

function SelectItem({
  className,
  children,
  label,
  prefix,
  disabled,
  disabledReason,
  onPointerUp,
  ...props
}: SelectItemProps) {
  const reason = useDisabledReason(disabledReason, props["aria-describedby"])

  return (
    <Tooltip id={reason.triggerId} tooltip={disabledReason} side="left">
      <SelectPrimitive.Item
        // Spread caller props first so the disabled reason can merge its description and pointer
        // handler.
        {...props}
        label={label ?? (typeof children === "string" ? children : undefined)}
        disabled={disabled === true || !!disabledReason}
        aria-describedby={reason.describedBy}
        onPointerUp={event => {
          onPointerUp?.(event)
          reason.onPointerUp(event)
        }}
        className={mergeClassName(
          className,
          popupItemClasses,
          "group/choice w-full gap-2 px-2 data-selected:text-ink",
        )}
      >
        {prefix != null && (
          <span className="flex shrink-0 text-ink-muted [&>svg]:size-4">{prefix}</span>
        )}

        <SelectPrimitive.ItemText className="truncate">{children}</SelectPrimitive.ItemText>

        <span
          aria-hidden
          className="ml-auto hidden shrink-0 pl-4 text-ink-muted group-data-selected/choice:flex"
        >
          <SelectPrimitive.ItemIndicator>
            <CheckIcon className="size-4" />
          </SelectPrimitive.ItemIndicator>
        </span>

        {reason.reasonText}
      </SelectPrimitive.Item>
    </Tooltip>
  )
}

function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      className={mergeClassName(className, popupSeparatorClasses)}
      {...props}
    />
  )
}

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
}
