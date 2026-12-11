import type { ComponentProps } from "react"
import { cn, type VariantProps } from "../lib/variants"
import { inputVariants, passwordManagerAttributes, type PasswordManagerProps } from "./input"

type TextareaProps = Omit<ComponentProps<"textarea">, "size"> &
  VariantProps<typeof inputVariants> &
  PasswordManagerProps

// Keep a single line as tall as an Input, with reading line heights for wrapped text.
const textLayout = { sm: "py-1 text-copy", md: "py-1.5 text-copy", lg: "text-sm" }

/**
 * A multi-line field that grows with its text up to 320px, then scrolls. A browser without
 * `field-sizing` keeps the `rows` height and scrolls from there.
 */
function Textarea({
  className,
  interactive,
  bordered,
  size,
  allowPasswordManager,
  ...props
}: TextareaProps) {
  return (
    <textarea
      className={inputVariants({
        interactive,
        bordered,
        size,
        className: cn(
          "max-h-80 overflow-y-auto resize-none field-sizing-content",
          textLayout[size ?? "md"],
          className,
        ),
      })}
      {...passwordManagerAttributes(allowPasswordManager)}
      {...props}
    />
  )
}

export { Textarea }
