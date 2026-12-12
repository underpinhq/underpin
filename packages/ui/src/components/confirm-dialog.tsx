"use client"

import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import { formatAriaKeys, useIsMac } from "../lib/shortcuts"
import { cn } from "../lib/variants"
import { Button, type ButtonProps } from "./button"
import { Callout, CalloutText } from "./callout"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
  useDialogValue,
} from "./dialog"
import { DisabledReason } from "./disabled-reason"
import { Input } from "./input"
import { Kbd } from "./kbd"
import { Label } from "./label"

interface ConfirmLabels {
  cancelLabel?: ReactNode
  /** Warning above the confirmation field. */
  irreversibleLabel?: ReactNode
  formatConfirmTextLabel?: (confirmText: string) => ReactNode
  /** Explain why the action is unavailable until the text matches. */
  formatConfirmTextReason?: (confirmText: string) => string
}

export interface ConfirmDialogProps extends ConfirmLabels {
  /** Omit `open` and supply `trigger` for an uncontrolled dialog. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  trigger?: ReactElement
  /** Ask a specific question, such as “Delete this share link?” */
  title: ReactNode
  description: ReactNode
  /** Name the action, such as “Delete share link”. */
  action: ReactNode
  /** Require typed confirmation or explain why the action is unavailable. */
  confirm?: ConfirmOptions
  /** Use `danger` for irreversible actions and `neutral` for reversible ones. */
  tone?: ButtonProps["tone"]
  isPending?: boolean
  /** Add fields directly under the description. The dialog already contains a form. */
  children?: ReactNode
  /**
   * Return a promise to prevent dismissal until it settles. Success closes the dialog and
   * rejection calls `onError`. For synchronous actions, close the dialog yourself.
   */
  onConfirm: () => void | Promise<unknown>
  /** A rejected promise leaves the dialog open for retry. */
  onError?: (error: unknown) => void
}

export type ConfirmMatch = "exact" | "loose"

export interface ConfirmOptions<Text = string> {
  /** Require users to type this text before an irreversible action. */
  text?: Text
  /** Defaults to `exact`. Use `loose` to ignore case and surrounding spaces. */
  match?: ConfirmMatch
  /** Capture the typed text for server validation. The field resets on each opening. */
  onTextChange?: (typed: string) => void
  /** Blocks submission and explains why. A typed confirmation takes precedence. */
  disabledReason?: string
}

type ItemText<T> = string | ((item: T) => string)

export interface ConfirmItemDialogProps<T> extends ConfirmLabels {
  /** Set to `null` to close the dialog. */
  item: T | null
  onClose: () => void
  title: ItemText<T>
  description: (item: T) => ReactNode
  action: ItemText<T>
  /** Confirmation text can depend on the selected item. */
  confirm?: ConfirmOptions<ItemText<T>>
  tone?: ButtonProps["tone"]
  onConfirm: (item: T) => Promise<unknown>
  onError?: (error: unknown) => void
}

function formatItemText<T>(text: ItemText<T>, item: T) {
  return typeof text === "function" ? text(item) : text
}

function isTypedMatch(typed: string, confirmText: string, match: ConfirmMatch) {
  if (match === "exact") return typed === confirmText
  return typed.trim().toLowerCase() === confirmText.trim().toLowerCase()
}

function formatDefaultConfirmTextLabel(confirmText: string) {
  return (
    <>
      Type <strong>{confirmText}</strong> to confirm
    </>
  )
}

function formatDefaultConfirmTextReason(confirmText: string) {
  return `Type ${confirmText} to confirm.`
}

const KEY_HINT_CLASSES = "pointer-coarse:hidden"

const CONFIRM_KEYS = "mod+enter"
const CANCEL_KEYS = "esc"

/**
 * Asks users to confirm an action and explains its consequences. Press Command+Enter on macOS or
 * Ctrl+Enter elsewhere to confirm.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  action,
  confirm,
  tone,
  isPending = false,
  children,
  onConfirm,
  onError,
  cancelLabel = "Cancel",
  irreversibleLabel = "This cannot be undone.",
  formatConfirmTextLabel = formatDefaultConfirmTextLabel,
  formatConfirmTextReason = formatDefaultConfirmTextReason,
}: ConfirmDialogProps) {
  const fieldId = useId()
  const mac = useIsMac()
  const inputRef = useRef<HTMLInputElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [ownOpen, setOwnOpen] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const [typed, setTyped] = useState("")
  const [shownOpen, setShownOpen] = useState(false)
  const isOpen = open ?? ownOpen
  const confirmText = confirm?.text
  const lockedReason =
    confirmText && !isTypedMatch(typed, confirmText, confirm?.match ?? "exact")
      ? formatConfirmTextReason(confirmText)
      : confirm?.disabledReason
  const pending = isPending || isRunning
  // Ignore a previous action’s completion after the dialog closes or reopens.
  const sessionRef = useRef(0)

  if (shownOpen !== isOpen) {
    setShownOpen(isOpen)
    if (isOpen) {
      setTyped("")
      setIsRunning(false)
    }
  }

  useEffect(
    () => () => {
      sessionRef.current += 1
    },
    [isOpen],
  )

  function setOpen(next: boolean) {
    if (open === undefined) setOwnOpen(next)
    onOpenChange?.(next)
  }

  async function run() {
    const result = onConfirm()
    if (!result) return

    const session = sessionRef.current
    setIsRunning(true)
    try {
      await result
      if (sessionRef.current === session) setOpen(false)
    } catch (error) {
      onError?.(error)
    } finally {
      if (sessionRef.current === session) setIsRunning(false)
    }
  }

  function confirmOnModEnter(event: KeyboardEvent) {
    const modOnly = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
    if (event.key !== "Enter" || event.repeat || !modOnly || event.shiftKey || event.altKey) return
    event.preventDefault()
    event.stopPropagation()
    if (!lockedReason && !pending) void run()
  }

  return (
    <Dialog
      open={isOpen}
      disablePointerDismissal
      onOpenChange={(next, details) => {
        if (!next && (pending || details.reason === "swipe")) return
        setOpen(next)
      }}
    >
      {trigger && <DialogTrigger render={trigger} />}

      <DialogContent
        role="alertdialog"
        // Focus Cancel first to avoid accidental confirmation.
        initialFocus={confirmText ? inputRef : cancelRef}
        dismissible={false}
        hideClose
        onKeyDown={confirmOnModEnter}
      >
        {/* Guard form submission as well as button clicks to cover Enter in the field. */}
        <form
          noValidate
          className="contents"
          onSubmit={event => {
            // React portals bubble submit events to the parent form.
            event.preventDefault()
            event.stopPropagation()
            if (!lockedReason && !pending) void run()
          }}
        >
          <DialogBody>
            <DialogHeader
              title={title}
              description={description && <span className="wrap-anywhere">{description}</span>}
            />

            {confirmText && (
              <>
                <Callout tone="danger">
                  <CalloutText>{irreversibleLabel}</CalloutText>
                </Callout>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={fieldId}>{formatConfirmTextLabel(confirmText)}</Label>
                  <Input
                    ref={inputRef}
                    id={fieldId}
                    value={typed}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={event => {
                      setTyped(event.target.value)
                      confirm?.onTextChange?.(event.target.value)
                    }}
                  />
                </div>
              </>
            )}

            {children}
          </DialogBody>

          <DialogFooter>
            <DialogClose
              ref={cancelRef}
              aria-keyshortcuts={formatAriaKeys(CANCEL_KEYS, mac)}
              suffix={
                <Kbd aria-hidden keys={CANCEL_KEYS} variant="plain" className={KEY_HINT_CLASSES} />
              }
            >
              {cancelLabel}
            </DialogClose>
            <DisabledReason reason={lockedReason}>
              <Button
                type="submit"
                tone={tone ?? "danger"}
                isPending={pending}
                aria-keyshortcuts={formatAriaKeys(CONFIRM_KEYS, mac)}
                suffix={
                  <Kbd
                    aria-hidden
                    keys={CONFIRM_KEYS}
                    variant="plain"
                    className={cn(KEY_HINT_CLASSES, "text-current opacity-75")}
                  />
                }
              >
                {action}
              </Button>
            </DisabledReason>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Confirms an action on the selected item and keeps its details visible until the dialog finishes
 * closing.
 */
export function ConfirmItemDialog<T>({
  item,
  onClose,
  title,
  description,
  action,
  confirm,
  onConfirm,
  ...props
}: ConfirmItemDialogProps<T>) {
  const shown = useDialogValue(item)

  return (
    <ConfirmDialog
      {...props}
      open={item !== null}
      title={shown === null ? "" : formatItemText(title, shown)}
      description={shown !== null && description(shown)}
      action={shown === null ? "" : formatItemText(action, shown)}
      confirm={
        confirm && {
          ...confirm,
          text: shown === null || !confirm.text ? undefined : formatItemText(confirm.text, shown),
        }
      }
      onOpenChange={open => !open && onClose()}
      onConfirm={() => (item === null ? undefined : onConfirm(item))}
    />
  )
}
