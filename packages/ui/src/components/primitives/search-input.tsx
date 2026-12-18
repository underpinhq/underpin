"use client"

import {
  type ComponentProps,
  type CompositionEvent,
  type KeyboardEvent,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
} from "react"
import { CancelIcon, SearchIcon } from "../../lib/icons"
import { inputAction } from "../../lib/input-action"
import { cn } from "../../lib/variants"
import { Button } from "./button"
import { Input } from "./input"

type SearchInputProps = Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string
  onValueChange: (value: string) => void
  /**
   * Wait this many milliseconds after typing before calling `onValueChange`. Enter and clearing
   * the field apply immediately. Composition must finish first.
   */
  debounce?: number
}

type SearchFieldProps = Omit<SearchInputProps, "debounce">

function SearchField({ ref, value, onValueChange, className, ...props }: SearchFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

  const action = inputAction[props.size ?? "md"]

  return (
    <div className={cn("relative", className)}>
      <Input
        ref={inputRef}
        value={value}
        prefix={<SearchIcon />}
        className={action.padding}
        onChange={event => onValueChange(event.target.value)}
        {...props}
      />

      {value.length > 0 && !props.disabled && !props.readOnly && (
        <Button
          variant="ghost"
          size={action.size}
          aria-label="Clear search"
          prefix={<CancelIcon />}
          className={action.className}
          onClick={() => {
            onValueChange("")
            inputRef.current?.focus()
          }}
        />
      )}
    </div>
  )
}

interface DebouncedSearchFieldProps extends SearchFieldProps {
  debounce: number
}

// Ignore echoes of the last search, including trimmed values, so newer edits survive a delayed
// response.
function DebouncedSearchField({
  value,
  onValueChange,
  onKeyDown,
  onCompositionStart,
  onCompositionEnd,
  debounce,
  ...props
}: DebouncedSearchFieldProps) {
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  const [written, setWritten] = useState(value)
  const [urgent, setUrgent] = useState(false)
  const [composing, setComposing] = useState(false)

  if (value !== seen) {
    setSeen(value)

    if (value !== written && value !== written.trim()) {
      setText(value)
      setWritten(value)
    }
  }

  // Inline callbacks must not restart the debounce timer.
  const write = useEffectEvent((next: string) => {
    setWritten(next)
    setUrgent(false)
    onValueChange(next)
  })

  useEffect(() => {
    if (text === written || composing) return

    const timer = setTimeout(() => write(text), urgent || !text ? 0 : debounce)
    return () => clearTimeout(timer)
  }, [text, written, urgent, composing, debounce])

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event)
    // Enter can confirm an input method candidate.
    if (event.key === "Enter" && !event.defaultPrevented && !event.nativeEvent.isComposing) {
      setUrgent(true)
    }
  }

  function handleCompositionStart(event: CompositionEvent<HTMLInputElement>) {
    onCompositionStart?.(event)
    setComposing(true)
  }

  function handleCompositionEnd(event: CompositionEvent<HTMLInputElement>) {
    onCompositionEnd?.(event)
    setComposing(false)
  }

  return (
    <SearchField
      value={text}
      onValueChange={next => {
        setText(next)
        setUrgent(false)
      }}
      onKeyDown={handleKeyDown}
      onCompositionStart={handleCompositionStart}
      onCompositionEnd={handleCompositionEnd}
      {...props}
    />
  )
}

/** Search field with an optional delay before reporting edits. Clearing restores focus. */
export function SearchInput({ debounce, ...props }: SearchInputProps) {
  if (debounce === undefined) return <SearchField {...props} />

  return <DebouncedSearchField debounce={debounce} {...props} />
}
