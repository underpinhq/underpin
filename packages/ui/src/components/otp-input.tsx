"use client"

import { sum } from "@underpin/utils"
import {
  type ChangeEvent,
  type ClipboardEvent,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { getOtpGroups, getOtpSlotRange, normalizeOtp, type OtpCharacters } from "../lib/otp"
import { variants, type VariantProps } from "../lib/variants"

const otpInputVariants = variants({
  slots: {
    root: "group/otp relative flex w-full min-w-0 items-center",
    // The real field, under the slots: it holds the value, the focus, the selection, autofill
    // and paste, and draws nothing of its own. 16px text keeps iOS from zooming in on focus, and
    // the long transition keeps Chrome's autofill tint from showing through the gaps.
    input:
      "absolute inset-0 size-full min-w-0 cursor-text appearance-none border-0 bg-transparent p-0 text-base text-transparent caret-transparent outline-none transition-[background-color] duration-[9999s] selection:bg-transparent disabled:cursor-default read-only:cursor-default",
    slots: "pointer-events-none relative flex min-w-0 items-center",
    group: "flex min-w-0 items-center",
    separator: "h-0.5 shrink-0 rounded-full bg-edge-strong",
    // A slot is drawn as a field: its ground, the strong edge, the value in ink. It shrinks
    // below its width when a long code meets a narrow column.
    slot: [
      "relative flex min-w-0 shrink items-center justify-center border border-edge-strong bg-field font-mono text-ink tabular-nums transition-[color,background-color,border-color] duration-75 ease-out",
      "group-data-invalid/otp:border-danger",
      "group-data-disabled/otp:bg-fill-subtle group-data-disabled/otp:text-ink-secondary",
      "group-data-pending/otp:text-ink-muted",
      // The caret's slot draws the one focus ring, as a focused field does.
      "data-active:outline-2 data-active:-outline-offset-1 data-active:outline-focus group-data-invalid/otp:data-active:outline-danger",
      "data-selected:bg-fill",
    ],
    caret:
      "pointer-events-none h-[1.15em] w-px animate-caret-blink bg-ink motion-reduce:animate-none",
  },

  variants: {
    // Slot heights sit above the field scale: a code is read and typed one character at a time,
    // so each takes a key-sized box.
    size: {
      sm: {
        slots: "gap-1.5",
        group: "gap-1",
        separator: "w-1.5",
        slot: "h-8 w-7 rounded-md text-sm",
      },
      md: {
        slots: "gap-2",
        group: "gap-1.5",
        separator: "w-2",
        slot: "h-10 w-9 rounded-md text-base",
      },
      lg: {
        slots: "gap-2.5",
        group: "gap-2",
        separator: "w-2.5",
        slot: "h-12 w-11 rounded-lg text-lg",
      },
    },
  },

  defaultVariants: {
    size: "md",
  },
})

export interface OtpInputProps
  extends
    Omit<
      ComponentProps<"input">,
      | "value"
      | "defaultValue"
      | "onChange"
      | "size"
      | "type"
      | "maxLength"
      | "pattern"
      | "inputMode"
      | "children"
    >,
    VariantProps<typeof otpInputVariants> {
  /** How many characters the code has. Defaults to 6. */
  length?: number
  /** Digits only, or letters and digits for a backup code. Defaults to `"numeric"`. */
  characters?: OtpCharacters
  /**
   * How many slots each group holds, drawn apart with a short dash: `[3, 3]` for `482-913`. By
   * default an even code of six or more splits in half, and a shorter one stays one run. The
   * counts add up to `length`.
   */
  groups?: number[]
  value?: string
  defaultValue?: string
  /** Called with the code, its separators and other stray characters already dropped. */
  onValueChange?: (value: string) => void
  /** Called once the last slot fills, by typing, a paste or autofill. */
  onComplete?: (value: string) => void
  /** Submits the form the field belongs to once the last slot fills. */
  submitOnComplete?: boolean
  /** Holds the code read-only in muted ink while it is being checked. */
  isPending?: boolean
}

/**
 * A one-time code, drawn as one slot per character. Under the slots sits one real `<input>`,
 * so autofill from an SMS or a password manager, paste, the platform keyboard, undo and a screen
 * reader all meet an ordinary text field. A pasted code drops its spaces and dashes, typing on a
 * filled slot replaces its character, and typing into a complete code starts a new one.
 */
function OtpInput({
  length = 6,
  characters = "numeric",
  groups,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onComplete,
  submitOnComplete,
  isPending,
  size,
  className,
  disabled,
  readOnly,
  onFocus,
  onBlur,
  onSelect,
  onKeyDown,
  onPaste,
  onClick,
  ...props
}: OtpInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const slotRefs = useRef<(HTMLDivElement | null)[]>([])
  const [ownValue, setOwnValue] = useState(
    () => normalizeOtp(defaultValue, characters, length).value,
  )
  const value =
    valueProp === undefined ? ownValue : normalizeOtp(valueProp, characters, length).value
  const [focused, setFocused] = useState(false)
  const [selection, setSelection] = useState<[number, number]>([value.length, value.length])
  // A selection to restore once React has written the new value, and whether to submit then.
  const [restore, setRestore] = useState<{ range: [number, number]; submit: boolean }>()
  const locked = disabled === true || readOnly === true || isPending === true
  const invalid = props["aria-invalid"] === true || props["aria-invalid"] === "true"
  const classes = otpInputVariants({ size })

  useLayoutEffect(() => {
    const input = inputRef.current
    if (!restore || !input) return
    if (document.activeElement === input) select(input, restore.range)
    if (restore.submit) input.form?.requestSubmit()
  }, [restore])

  function select(input: HTMLInputElement, range: [number, number]) {
    input.setSelectionRange(range[0], range[1])
    setSelection(range)
  }

  function commit(next: string, caret: number) {
    const changed = next !== value
    const complete = changed && next.length === length
    if (changed) {
      if (valueProp === undefined) setOwnValue(next)
      onValueChange?.(next)
      if (complete) onComplete?.(next)
    }
    setRestore({
      range: getOtpSlotRange(caret, next),
      submit: submitOnComplete === true && complete,
    })
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    let text = input.value
    let caret = input.selectionStart ?? text.length
    // A key pressed after a complete code starts the next one, so a rejected code is retyped
    // without clearing it first.
    if (value.length === length && text.length > length && text.startsWith(value)) {
      text = text.slice(length)
      caret = text.length
    }
    const next = normalizeOtp(text, characters, length, caret)
    commit(next.value, next.caret)
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    onPaste?.(event)
    if (event.defaultPrevented) return
    // The field takes the paste itself: the browser would insert the text raw, and a code
    // copied as `482 913` would arrive one slot short.
    event.preventDefault()
    if (locked) return
    const pasted = normalizeOtp(event.clipboardData.getData("text"), characters, length).value
    if (!pasted) return
    // A whole code replaces whatever is there; a part goes in at the caret.
    if (pasted.length === length) return commit(pasted, length)
    const input = event.currentTarget
    const start = input.selectionStart ?? value.length
    const end = input.selectionEnd ?? start
    const next = (value.slice(0, start) + pasted + value.slice(end)).slice(0, length)
    commit(next, Math.min(start + pasted.length, next.length))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event)
    const input = event.currentTarget
    if (
      event.defaultPrevented ||
      event.shiftKey ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey
    ) {
      return
    }
    // The caret moves a slot at a time: the browser's own step would collapse the selected
    // character and land on the same slot again.
    const start = input.selectionStart ?? value.length
    const end = input.selectionEnd ?? start
    let index: number | undefined
    if (event.key === "ArrowLeft") index = Math.max(0, start - 1)
    if (event.key === "ArrowRight") index = start === end ? start + 1 : end
    if (event.key === "Home" || event.key === "ArrowUp") index = 0
    if (event.key === "End" || event.key === "ArrowDown") index = value.length
    if (index === undefined) return
    event.preventDefault()
    select(input, getOtpSlotRange(index, value))
  }

  function handleSelect(event: SyntheticEvent<HTMLInputElement>) {
    onSelect?.(event)
    const input = event.currentTarget
    const start = input.selectionStart ?? 0
    const end = input.selectionEnd ?? start
    // A caret before a character selects that character, so the slot shows where the next key
    // lands and the key replaces it.
    if (start === end && start < input.value.length) return select(input, [start, start + 1])
    setSelection([start, end])
  }

  function handleFocus(event: FocusEvent<HTMLInputElement>) {
    onFocus?.(event)
    setFocused(true)
    // A complete code is selected whole, so typing replaces it; otherwise the caret waits after
    // the last character. A click then moves it to the slot under the pointer.
    const input = event.currentTarget
    select(input, value.length === length ? [0, length] : [value.length, value.length])
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    onBlur?.(event)
    setFocused(false)
  }

  function handleClick(event: MouseEvent<HTMLInputElement>) {
    onClick?.(event)
    const input = event.currentTarget
    if (locked) return
    const index = slotRefs.current.findIndex(
      slot => slot !== null && event.clientX < slot.getBoundingClientRect().right,
    )
    select(input, getOtpSlotRange(index === -1 ? value.length : index, value))
  }

  const [start, end] = selection
  const active = focused && !locked
  const runs = groups ?? getOtpGroups(length)

  return (
    <div
      data-slot="otp-input"
      data-disabled={disabled === true || undefined}
      data-invalid={invalid || undefined}
      data-pending={isPending === true || undefined}
      data-complete={value.length === length || undefined}
      className={classes.root({ className })}
    >
      <input
        ref={inputRef}
        type="text"
        value={value}
        inputMode={characters === "numeric" ? "numeric" : "text"}
        autoComplete="one-time-code"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        pattern={characters === "numeric" ? "[0-9]*" : "[0-9A-Za-z]*"}
        disabled={disabled}
        readOnly={readOnly === true || isPending === true}
        aria-busy={isPending === true || undefined}
        className={classes.input()}
        onChange={handleChange}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        onSelect={handleSelect}
        onFocus={handleFocus}
        onClick={handleClick}
        onBlur={handleBlur}
        {...props}
      />
      <div aria-hidden className={classes.slots()}>
        {runs.map((count, groupIndex) => {
          const first = sum(runs.slice(0, groupIndex))

          return [
            groupIndex > 0 && <span key={`separator-${first}`} className={classes.separator()} />,
            <div key={first} className={classes.group()}>
              {Array.from({ length: count }, (_, step) => {
                const index = first + step
                const isCaret = active && start === end && start === index
                // A complete code with the caret after it rings its last slot, so focus still shows.
                const isActive =
                  active &&
                  (isCaret ||
                    (end - start === 1 && start === index) ||
                    (start === end && start === length && index === length - 1))
                const isSelected = active && end - start > 1 && index >= start && index < end

                return (
                  <div
                    key={index}
                    ref={slot => {
                      slotRefs.current[index] = slot
                    }}
                    data-active={isActive || undefined}
                    data-selected={isSelected || undefined}
                    data-filled={index < value.length || undefined}
                    className={classes.slot()}
                  >
                    {value[index]}
                    {isCaret && <span className={classes.caret()} />}
                  </div>
                )
              })}
            </div>,
          ]
        })}
      </div>
    </div>
  )
}

export { OtpInput, otpInputVariants }
