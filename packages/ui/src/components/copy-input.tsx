import type { ComponentProps } from "react"
import { cn } from "../lib/variants"
import { CopyButton } from "./copy-button"
import { Input } from "./input"

type CopyInputProps = Omit<ComponentProps<typeof Input>, "value" | "readOnly"> & {
  value: string
}

/**
 * Read-only input with a copy-to-clipboard button pinned to its right edge. Props go to the
 * input itself so `ref`, `aria-label` and font classes land on the field.
 */
export function CopyInput({ value, className, onFocus, ...props }: CopyInputProps) {
  return (
    <div className="relative w-full">
      {/* A field that exists to be copied is never a credential to fill, and a password
          manager's inline button would sit under the copy button. */}
      <Input
        readOnly
        value={value}
        className={cn("pr-10", className)}
        onFocus={event => {
          event.currentTarget.select()
          onFocus?.(event)
        }}
        data-1p-ignore
        data-lpignore="true"
        data-bwignore
        {...props}
      />

      <CopyButton
        value={value}
        variant="ghost"
        className="absolute top-1/2 right-1 -translate-y-1/2"
      />
    </div>
  )
}
