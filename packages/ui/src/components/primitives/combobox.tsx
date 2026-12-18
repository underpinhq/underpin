"use client"

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import type { BaseUIEvent } from "@base-ui/react/types"
import {
  type ClipboardEvent,
  type ComponentProps,
  createContext,
  type KeyboardEvent,
  type ReactNode,
  use,
  useEffect,
  useRef,
  useState,
} from "react"
import {
  POPUP_SIDE_OFFSET,
  popoverAnimationClasses,
  popupEmptyClasses,
  popupGroupLabelClasses,
  popupItemClasses,
  popupSeparatorClasses,
  popupSurfaceClasses,
} from "../../lib/classes"
import {
  type ComboboxCreateOption,
  createComboboxCreateOption,
  isComboboxCreateOption,
  splitComboboxTerms,
} from "../../lib/combobox-create"
import { isDevelopment } from "../../lib/env"
import { CancelIcon, CheckIcon, ChevronsUpDownIcon, PlusIcon, SearchIcon } from "../../lib/icons"
import { mergeClassName } from "../../lib/merge-class-name"
import { cn, variants, type VariantProps } from "../../lib/variants"
import { badgeVariants } from "./badge"
import { inputVariants, passwordManagerAttributes, type PasswordManagerProps } from "./input"
import { Kbd } from "./kbd"

interface ComboboxValueContext {
  multiple: boolean
  values: readonly unknown[]
  items: readonly unknown[]
  readOnly: boolean
  disabled: boolean
  getLabel: (value: unknown) => string
  addValues: (added: readonly unknown[], event: Event) => void
  setInputValue: (text: string, event: Event) => void
}

const ComboboxValueContext = createContext<ComboboxValueContext | null>(null)

function readDefaultLabel(value: unknown) {
  if (typeof value === "object" && value !== null && "label" in value) return String(value.label)
  return String(value)
}

function flattenItems(items: readonly unknown[] | undefined): unknown[] {
  return (items ?? []).flatMap(item =>
    typeof item === "object" && item !== null && "items" in item && Array.isArray(item.items)
      ? item.items
      : [item],
  )
}

// Base UI keeps its change event factory private. Chips need the same cancellation API.
function createChangeDetails(event: Event): ComboboxPrimitive.Root.ChangeEventDetails {
  let isCanceled = false
  let isPropagationAllowed = false

  return {
    reason: "none",
    event,
    trigger: undefined,
    cancel: () => {
      isCanceled = true
    },
    allowPropagation: () => {
      isPropagationAllowed = true
    },
    get isCanceled() {
      return isCanceled
    },
    get isPropagationAllowed() {
      return isPropagationAllowed
    },
  }
}

/**
 * Filters a list as users type and accepts one or more options. Use `Autocomplete` for free text.
 */
function Combobox<Value, Multiple extends boolean | undefined = false, Item = Value>({
  value,
  defaultValue,
  onValueChange,
  inputValue,
  defaultInputValue,
  onInputValueChange,
  ...props
}: ComboboxPrimitive.Root.Props<Value, Multiple, Item>) {
  const [ownValue, setOwnValue] = useState(defaultValue)
  const [ownInputValue, setOwnInputValue] = useState(defaultInputValue ?? "")
  const isControlled = value !== undefined
  const current = isControlled ? value : ownValue
  const multiple = props.multiple === true

  function handleValueChange(
    next: Parameters<NonNullable<typeof onValueChange>>[0],
    details: ComboboxPrimitive.Root.ChangeEventDetails,
  ) {
    // Let the caller cancel before updating the selected values.
    onValueChange?.(next, details)
    if (!isControlled && !details.isCanceled) setOwnValue(next)
  }

  function handleInputValueChange(
    next: string,
    details: ComboboxPrimitive.Root.ChangeEventDetails,
  ) {
    onInputValueChange?.(next, details)
    if (inputValue === undefined && !details.isCanceled) setOwnInputValue(next)
  }

  const getLabel = (props.itemToStringLabel ?? readDefaultLabel) as (value: unknown) => string
  const values: readonly unknown[] = multiple && Array.isArray(current) ? current : []

  const context: ComboboxValueContext = {
    multiple,
    values,
    items: flattenItems(props.items as readonly unknown[] | undefined),
    readOnly: props.readOnly === true,
    disabled: props.disabled === true,
    getLabel,
    addValues: (added, event) => {
      if (!added.length) return
      const next = [...values, ...added] as Parameters<NonNullable<typeof onValueChange>>[0]
      handleValueChange(next, createChangeDetails(event))
    },
    setInputValue: (text, event) => handleInputValueChange(text, createChangeDetails(event)),
  }

  return (
    <ComboboxValueContext value={context}>
      <ComboboxPrimitive.Root
        {...props}
        {...(multiple
          ? {
              // An empty array keeps Base UI controlled before the first pick.
              value: (current ?? []) as typeof value,
              inputValue: inputValue ?? ownInputValue,
              onValueChange: handleValueChange,
              onInputValueChange: handleInputValueChange,
            }
          : {
              value,
              defaultValue,
              inputValue,
              defaultInputValue,
              onValueChange,
              onInputValueChange,
            })}
      />
    </ComboboxValueContext>
  )
}

/** Pass each group’s `items` here and render them with `ComboboxCollection`. */
const ComboboxGroup = ComboboxPrimitive.Group
/** Use a render function to show the chips of an uncontrolled `multiple` field. */
const ComboboxValue = ComboboxPrimitive.Value
const ComboboxCollection = ComboboxPrimitive.Collection

interface ComboboxFieldTriggerProps
  extends ComboboxPrimitive.Trigger.Props, Pick<VariantProps<typeof inputVariants>, "size"> {
  variant?: "field"
}

interface ComboboxButtonTriggerProps extends ComboboxPrimitive.Trigger.Props {
  variant: "button"
  size?: never
}

type ComboboxTriggerProps = ComboboxFieldTriggerProps | ComboboxButtonTriggerProps

/**
 * Shows the selected value by default. Use `variant="button"` with `render={<Button />}` to open
 * the popup from an action.
 */
function ComboboxTrigger(props: ComboboxTriggerProps) {
  if (props.variant === "button") {
    const { variant: _variant, size: _size, ...buttonProps } = props

    return (
      // The button role lets its text name the trigger instead of exposing an empty combobox.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      <ComboboxPrimitive.Trigger role="button" {...buttonProps} />
    )
  }

  const { children, className, size, variant: _variant, ...fieldProps } = props

  return (
    <ComboboxPrimitive.Trigger
      className={mergeClassName(
        className,
        inputVariants({ interactive: true, size }),
        "flex items-center justify-between",
      )}
      {...fieldProps}
    >
      <span className="flex min-w-0 items-center gap-2 truncate">{children}</span>
      <ComboboxPrimitive.Icon
        render={<ChevronsUpDownIcon className="ml-1 size-3.5 shrink-0 text-ink-muted" />}
      />
    </ComboboxPrimitive.Trigger>
  )
}

/** For an inline list, place `ComboboxList` directly after this input and omit `ComboboxContent`. */
function ComboboxInput({
  className,
  interactive,
  size,
  allowPasswordManager,
  ...props
}: Omit<ComboboxPrimitive.Input.Props, "size"> &
  VariantProps<typeof inputVariants> &
  PasswordManagerProps) {
  return (
    <ComboboxPrimitive.Input
      className={mergeClassName(className, inputVariants({ interactive, size }))}
      {...passwordManagerAttributes(allowPasswordManager)}
      {...props}
    />
  )
}

interface ComboboxSearchProps
  extends Omit<ComboboxPrimitive.Input.Props, "size">, PasswordManagerProps {}

/** Place above `ComboboxList` when a trigger opens the popup. Escape keeps the selection. */
function ComboboxSearch({ className, allowPasswordManager, ...props }: ComboboxSearchProps) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b px-3 text-ink-muted">
      <SearchIcon aria-hidden className="size-4 shrink-0" />
      <ComboboxPrimitive.Input
        className={mergeClassName(
          className,
          "h-9 min-w-0 flex-1 bg-transparent text-control text-ink outline-none placeholder:text-ink-muted pointer-coarse:h-10",
        )}
        {...passwordManagerAttributes(allowPasswordManager)}
        {...props}
      />
    </div>
  )
}

const comboboxChipsVariants = variants({
  // The inner input supplies the remaining inset so the placeholder aligns with a plain field.
  base: [
    "flex cursor-text flex-wrap items-center gap-1",
    "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-1 has-[input:focus-visible]:outline-focus has-[input:focus-visible]:outline-solid",
    "has-[input[aria-invalid=true]]:border-danger has-[input[aria-invalid=true]:focus-visible]:outline-danger",
    "data-disabled:cursor-default data-disabled:bg-fill-subtle data-disabled:text-ink-secondary",
  ],

  variants: {
    size: {
      sm: "px-1 py-0.75",
      md: "px-1.25 py-1.25",
      lg: "px-1.75 py-1.75",
    },
  },

  defaultVariants: {
    size: "md",
  },
})

interface ComboboxChipsAnnouncements {
  added?: (label: string) => string
  removed?: (label: string) => string
}

interface ComboboxChipsProps
  extends ComboboxPrimitive.Chips.Props, VariantProps<typeof comboboxChipsVariants> {
  /** Override the screen reader messages for added and removed values. */
  announcements?: ComboboxChipsAnnouncements
}

function announceAdded(label: string) {
  return `Added ${label}`
}

function announceRemoved(label: string) {
  return `Removed ${label}`
}

// Count repeated labels separately so removing one chip announces only one change.
function subtractLabels(next: readonly string[], previous: readonly string[]) {
  const left = [...previous]

  return next.filter(label => {
    const index = left.indexOf(label)
    if (index === -1) return true
    left.splice(index, 1)
    return false
  })
}

/**
 * For `multiple`, place the chips before `ComboboxChipsInput`. Screen readers announce changes
 * while the field has focus.
 */
function ComboboxChips({ className, size, announcements, children, ...props }: ComboboxChipsProps) {
  const context = use(ComboboxValueContext)
  const fieldRef = useRef<HTMLDivElement>(null)
  const regionRef = useRef<HTMLSpanElement>(null)
  const labels = context?.values.map(value => context.getLabel(value)) ?? []
  const previousRef = useRef(labels)
  const added = announcements?.added ?? announceAdded
  const removed = announcements?.removed ?? announceRemoved

  useEffect(() => {
    const previous = previousRef.current
    previousRef.current = labels

    const region = regionRef.current
    if (!region || !fieldRef.current?.contains(document.activeElement)) return

    const message = [
      ...subtractLabels(labels, previous).map(added),
      ...subtractLabels(previous, labels).map(removed),
    ].join(". ")
    if (message) region.textContent = message
  })

  return (
    // The toolbar role keeps screen readers in focus mode for arrow navigation.
    <ComboboxPrimitive.Chips
      ref={fieldRef}
      data-size={size ?? "md"}
      className={mergeClassName(
        className,
        inputVariants({ size }),
        comboboxChipsVariants({ size }),
      )}
      render={<ComboboxPrimitive.InputGroup />}
      {...props}
    >
      {children}
      <span ref={regionRef} aria-live="polite" className="sr-only" />
    </ComboboxPrimitive.Chips>
  )
}

interface ComboboxChipProps extends ComboboxPrimitive.Chip.Props {
  /** Name the remove button when the chip contains more than plain text. */
  label?: string
}

/** Use the arrow keys to reach a chip and Backspace or Delete to remove it. */
function ComboboxChip({ className, children, label, ...props }: ComboboxChipProps) {
  const name = label ?? (typeof children === "string" ? children : undefined)

  useEffect(() => {
    if (name === undefined && isDevelopment()) {
      console.warn(
        "ComboboxChip: children that are not a plain string need a `label`, or its remove button is named only “Remove”.",
      )
    }
  }, [name])

  return (
    <ComboboxPrimitive.Chip
      // `aria-readonly` belongs on the input. Base UI also applies it to the chip’s plain div.
      aria-readonly={undefined}
      className={mergeClassName(
        className,
        badgeVariants({ tone: "neutral", variant: "outline", size: "md" }),
        "max-w-full gap-1 pe-0.5 font-sans font-normal text-ink data-disabled:text-ink-secondary has-aria-disabled:pe-1.5",
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <ComboboxPrimitive.ChipRemove
        aria-label={name ? `Remove ${name}` : "Remove"}
        className="flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-ink-muted hover:bg-fill hover:text-ink aria-disabled:hidden [&>svg]:size-3"
      >
        <CancelIcon />
      </ComboboxPrimitive.ChipRemove>
    </ComboboxPrimitive.Chip>
  )
}

// Enter toggles an option. A comma can only add it.
function addHighlightedOnComma(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "," || event.nativeEvent.isComposing) return

  const listId = event.currentTarget.getAttribute("aria-controls")
  const list = listId ? document.getElementById(listId) : null
  const highlighted = list?.querySelector<HTMLElement>("[data-highlighted]")
  if (!highlighted) return

  event.preventDefault()
  if (!highlighted.hasAttribute("data-selected")) highlighted.click()
}

// Without this guard, a second Escape clears all selected chips.
function keepChipsOnEscape(event: BaseUIEvent<KeyboardEvent<HTMLInputElement>>) {
  if (event.key !== "Escape" || event.currentTarget.getAttribute("aria-expanded") === "true") return

  event.preventBaseUIHandler()
}

function isTermOf(context: ComboboxValueContext, value: unknown, term: string) {
  return context.getLabel(value).toLocaleLowerCase() === term
}

interface PasteOptions {
  creatable: boolean
  /** Zero means no limit. */
  maxLength: number
}

// Leave unmatched and overlong terms in the input so pasting never loses text.
function resolvePastedTerms(
  context: ComboboxValueContext,
  terms: string[],
  { creatable, maxLength }: PasteOptions,
) {
  const added: unknown[] = []
  const rest: string[] = []

  for (const term of terms) {
    if (maxLength > 0 && term.length > maxLength) {
      rest.push(term)
      continue
    }

    const key = term.toLocaleLowerCase()
    const item = context.items.find(
      candidate => !isComboboxCreateOption(candidate) && isTermOf(context, candidate, key),
    )

    if ([...context.values, ...added].some(value => isTermOf(context, value, key))) continue
    if (item !== undefined) added.push(item)
    else if (creatable) added.push(createComboboxCreateOption(term))
    else rest.push(term)
  }

  return { added, rest }
}

interface ComboboxChipsInputProps
  extends Omit<ComboboxPrimitive.Input.Props, "size">, PasswordManagerProps {
  /**
   * By default a comma adds the highlighted option and paste splits lists. Disable for labels
   * containing commas.
   */
  commaAdds?: boolean
  /** Returns unmatched pasted terms as create options for `splitComboboxCreateValue`. */
  creatable?: boolean
}

/**
 * Matches pasted terms against the root’s `items` by label, ignoring case. Commas and line breaks
 * separate terms.
 */
function ComboboxChipsInput({
  className,
  allowPasswordManager,
  commaAdds = true,
  creatable = false,
  onKeyDown,
  onPaste,
  ...props
}: ComboboxChipsInputProps) {
  const context = use(ComboboxValueContext)

  function handlePaste(event: BaseUIEvent<ClipboardEvent<HTMLInputElement>>) {
    onPaste?.(event)
    if (event.defaultPrevented || !commaAdds || !context?.multiple) return
    if (context.readOnly || context.disabled) return

    const terms = splitComboboxTerms(event.clipboardData.getData("text"))
    if (terms.length < 2) return

    event.preventDefault()
    const input = event.currentTarget
    const typed = input.value.trim()
    const { added, rest } = resolvePastedTerms(context, terms, {
      creatable,
      maxLength: input.maxLength,
    })
    context.addValues(added, event.nativeEvent)
    context.setInputValue([typed, ...rest].filter(Boolean).join(", "), event.nativeEvent)
  }

  return (
    <ComboboxPrimitive.Input
      className={mergeClassName(
        className,
        "min-w-16 flex-1 bg-transparent px-1.75 py-0.5 text-ink outline-none placeholder:text-ink-muted in-data-[size=sm]:px-1 disabled:cursor-default",
      )}
      {...passwordManagerAttributes(allowPasswordManager)}
      onKeyDown={event => {
        onKeyDown?.(event)
        keepChipsOnEscape(event)
        if (commaAdds && !event.defaultPrevented) addHighlightedOnComma(event)
      }}
      onPaste={handlePaste}
      {...props}
    />
  )
}

/**
 * Wrap the popup list and any search field or footer. Place `ComboboxEmpty` and `ComboboxStatus`
 * beside the list.
 */
function ComboboxContent({
  className,
  children,
  align,
  side,
  sideOffset = POPUP_SIDE_OFFSET,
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
          className={mergeClassName(
            className,
            popupSurfaceClasses,
            "relative z-50 isolate flex max-h-(--available-height) min-w-(--anchor-width) flex-col overflow-hidden outline-none",
            popoverAnimationClasses,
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
 * Accepts children or a function for each filtered item. In a popover, set a maximum height that
 * leaves room for other controls.
 */
function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ComboboxPrimitive.List
      className={mergeClassName(
        className,
        "max-h-[var(--available-height,18rem)] overflow-y-auto overscroll-contain p-1 empty:p-0",
      )}
      {...props}
    />
  )
}

/** Use `prefix` for an icon and `suffix` for a count or shortcut. */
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
      className={mergeClassName(className, popupItemClasses, "group/choice w-full gap-2 px-2")}
      {...props}
    >
      {/* `:where()` lets the icon override its default size. */}
      {prefix != null && (
        <span className="flex shrink-0 text-ink-muted [:where(&>svg)]:size-4">{prefix}</span>
      )}
      <span className="truncate">{children}</span>
      {suffix != null && (
        <span className="ml-auto shrink-0 pl-4 text-ink-muted tabular-nums">{suffix}</span>
      )}
      {/* Two auto margins would split the space and move the suffix away from the check. */}
      <span
        aria-hidden
        className={cn(
          "hidden shrink-0 text-ink-muted group-data-selected/choice:flex",
          suffix == null ? "ml-auto pl-4" : "pl-2",
        )}
      >
        <ComboboxPrimitive.ItemIndicator>
          <CheckIcon className="size-4" />
        </ComboboxPrimitive.ItemIndicator>
      </span>
    </ComboboxPrimitive.Item>
  )
}

interface ComboboxCreateItemProps extends Omit<
  ComboboxPrimitive.Item.Props,
  "value" | "prefix" | "children"
> {
  /** Use the result of `findComboboxCreateOption`. */
  value: ComboboxCreateOption
  /** Defaults to a plus icon. */
  prefix?: ReactNode
  /** Defaults to “Create” followed by the quoted term. */
  children?: ReactNode
}

/** Render the create option inside the list so users can reach it with the keyboard. */
function ComboboxCreateItem({
  value,
  prefix = <PlusIcon />,
  children,
  ...props
}: ComboboxCreateItemProps) {
  return (
    <ComboboxItem value={value} prefix={prefix} {...props}>
      {children ?? `Create “${value.create}”`}
    </ComboboxItem>
  )
}

function ComboboxGroupLabel({ className, ...props }: ComboboxPrimitive.GroupLabel.Props) {
  return (
    <ComboboxPrimitive.GroupLabel
      className={mergeClassName(className, popupGroupLabelClasses)}
      {...props}
    />
  )
}

function ComboboxSeparator({ className, ...props }: ComboboxPrimitive.Separator.Props) {
  return (
    <ComboboxPrimitive.Separator
      className={mergeClassName(className, popupSeparatorClasses)}
      {...props}
    />
  )
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty className={mergeClassName(className, popupEmptyClasses)} {...props} />
  )
}

/**
 * Keep this live region mounted and change its contents as results load. For server searches, set
 * `filter={null}` on the root.
 */
function ComboboxStatus({ className, ...props }: ComboboxPrimitive.Status.Props) {
  return (
    <ComboboxPrimitive.Status className={mergeClassName(className, popupEmptyClasses)} {...props} />
  )
}

interface ComboboxFooterProps extends ComponentProps<"div"> {}

/** Place keyboard hints below the list inside `ComboboxContent`. */
function ComboboxFooter({ className, ...props }: ComboboxFooterProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-2 text-xs text-ink-muted",
        className,
      )}
      {...props}
    />
  )
}

interface ComboboxKeyHintProps extends ComponentProps<"span"> {
  /** Pass an array to show multiple keys. */
  keys: string | string[]
}

/** Pairs keys with their action in `ComboboxFooter`. */
function ComboboxKeyHint({ keys, className, children, ...props }: ComboboxKeyHintProps) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} {...props}>
      <span className="inline-flex gap-0.5">
        {(Array.isArray(keys) ? keys : [keys]).map(key => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </span>
      {children}
    </span>
  )
}

export {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxCreateItem,
  ComboboxEmpty,
  ComboboxFooter,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxKeyHint,
  ComboboxList,
  ComboboxSearch,
  ComboboxSeparator,
  ComboboxStatus,
  ComboboxTrigger,
  ComboboxValue,
}
