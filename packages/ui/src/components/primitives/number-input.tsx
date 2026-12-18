"use client"

import type { ComponentProps } from "react"
import { Input } from "./input"

type NumberInputProps = Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: number | null | undefined
  onValueChange: (value: number | null | undefined) => void
  integer?: boolean
  nullable?: boolean
}

/**
 * Parses the field value as a number. Clearing the field returns `undefined`, or `null` when
 * `nullable` is set.
 */
export function NumberInput({
  value,
  onValueChange,
  integer,
  nullable,
  ...props
}: NumberInputProps) {
  function parse(raw: string) {
    if (raw === "") return nullable ? null : undefined
    return integer ? Number.parseInt(raw, 10) : Number.parseFloat(raw)
  }

  return (
    <Input
      type="number"
      value={value ?? ""}
      onChange={event => onValueChange(parse(event.target.value))}
      {...props}
    />
  )
}
