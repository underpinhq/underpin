import type { ComponentProps } from "react"
import { cn, type VariantProps } from "../lib/variants"
import { inputVariants, passwordManagerAttributes, type PasswordManagerProps } from "./input"

type TextareaProps = Omit<ComponentProps<"textarea">, "size"> &
  VariantProps<typeof inputVariants> &
  PasswordManagerProps

const textLayout = { sm: "py-1 text-copy", md: "py-1.5 text-copy", lg: "text-sm" }

/**
 * Grows with the text up to 320px, then scrolls. Browsers without `field-sizing` use `rows` for
 * the height.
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
