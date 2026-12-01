"use client"

import {
  cloneElement,
  type CSSProperties,
  type ReactElement,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { cn } from "./variants"

/**
 * The frame around an `Input` with a prefix, kept in `lib/` so it stays out of the public
 * exports and `Input` stays usable from a server component.
 */

const PREFIX_PADDING: Record<number, string> = { 2: "ps-2", 3: "ps-3", 3.5: "ps-3.5" }

interface InputPrefixFrameProps {
  prefix: string

  /** The field's start padding in spacing steps, where the prefix starts. */
  inset: number

  /** The field's text size, so the prefix matches the value. */
  className?: string

  /** The input, which runs under the prefix and reads its width from `--input-prefix`. */
  children: ReactElement<{ style?: CSSProperties }>
}

/**
 * Draws the prefix over the start of the input and sets `--input-prefix` on the input to the
 * prefix's width with its start padding, read after layout and kept current as the font or the
 * text changes. Until it is read (on the server, before hydration) an estimate from its length
 * stands in, close enough that the value does not jump far when the real width lands.
 */
export function InputPrefixFrame({ prefix, inset, className, children }: InputPrefixFrameProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState<number>()

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.borderBoxSize[0]?.inlineSize ?? element.offsetWidth)
    })

    observer.observe(element)
    return () => observer.disconnect()
  }, [prefix])

  // Half an em per character is close to Inter's average lowercase width.
  const estimate = `calc(${prefix.length} * 0.5em + var(--spacing) * ${inset})`
  const style = {
    "--input-prefix": width === undefined ? estimate : `${width}px`,
    ...children.props.style,
  } as CSSProperties

  return (
    <div className="relative flex w-full self-stretch">
      {cloneElement(children, { style })}
      <span
        ref={ref}
        className={cn(
          // Past the input's 1px border, so the prefix starts where a value would.
          "pointer-events-none absolute inset-y-0 start-px flex items-center whitespace-nowrap text-ink-muted select-none",
          PREFIX_PADDING[inset],
          className,
        )}
      >
        {prefix}
      </span>
    </div>
  )
}
