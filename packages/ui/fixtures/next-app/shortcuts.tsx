"use client"

import { PopoverContent } from "@underpin/ui/popover"
import { onModEnter } from "@underpin/ui/shortcuts"

interface ShortcutProps {
  handleGenerate: () => void
  form: { handleSubmit: () => Promise<void> }
}

export function ShortcutTypes({ handleGenerate, form }: ShortcutProps) {
  return (
    <PopoverContent onKeyDown={onModEnter(handleGenerate)}>
      <form onKeyDown={onModEnter(() => void form.handleSubmit())} />
    </PopoverContent>
  )
}
