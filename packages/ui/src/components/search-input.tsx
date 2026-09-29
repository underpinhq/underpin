"use client"

import type { ComponentProps } from "react"
import { SearchIcon, XIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { Input } from "./input"

type SearchInputProps = Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string
  onValueChange: (value: string) => void
}

/**
 * Text input with a leading search icon and a clear button once it holds a value. Labels and
 * placeholders come from the caller.
 */
export function SearchInput({ value, onValueChange, className, ...props }: SearchInputProps) {
  return (
    <div className={cn("relative", className)}>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />

      {/* Nothing typed into a search box belongs in a vault, and the clear button already
          owns the right edge a password manager would put its own button on. */}
      <Input
        value={value}
        className="pr-9 pl-8.5"
        onChange={event => onValueChange(event.target.value)}
        data-1p-ignore
        data-lpignore="true"
        data-bwignore
        {...props}
      />

      {value.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          aria-label="Clear search"
          prefix={<XIcon />}
          className="absolute top-1/2 right-1 -translate-y-1/2"
          onClick={() => onValueChange("")}
        />
      )}
    </div>
  )
}
