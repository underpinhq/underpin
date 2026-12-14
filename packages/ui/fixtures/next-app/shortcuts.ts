import type { PopoverContent } from "@underpin/ui/popover"
import { onModEnter } from "@underpin/ui/shortcuts"
import type { ComponentProps } from "react"

export function checkShortcuts(
  handleGenerate: () => void,
  form: { handleSubmit: () => Promise<void> },
) {
  onModEnter(handleGenerate) satisfies ComponentProps<typeof PopoverContent>["onKeyDown"]
  onModEnter(() => void form.handleSubmit()) satisfies ComponentProps<"form">["onKeyDown"]
}
