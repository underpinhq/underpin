import type { ComponentProps } from "react"
import { cn, type VariantProps } from "../lib/variants"
import { inputVariants, passwordManagerAttributes, type PasswordManagerProps } from "./input"

type TextareaProps = Omit<ComponentProps<"textarea">, "size"> &
  VariantProps<typeof inputVariants> &
  PasswordManagerProps

function Textarea({ className, hover, size, allowPasswordManager, ...props }: TextareaProps) {
  return (
    <textarea
      className={inputVariants({
        hover,
        size,
        className: cn("leading-normal resize-none field-sizing-content", className),
      })}
      {...passwordManagerAttributes(allowPasswordManager)}
      {...props}
    />
  )
}

export { Textarea }
