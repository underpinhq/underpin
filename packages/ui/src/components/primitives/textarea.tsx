import type { ComponentProps } from "react"
import { variants, type VariantProps } from "../../lib/variants"
import { inputVariants, passwordManagerAttributes, type PasswordManagerProps } from "./input"

/** Use on a read-only preview to match the field's padding, typography and border. */
const textareaVariants = variants({
  extend: inputVariants,
  base: "max-h-80 overflow-y-auto resize-none field-sizing-content",
  variants: {
    size: {
      sm: "py-1 text-copy",
      md: "py-1.5 text-copy",
    },
  },
})

type TextareaProps = Omit<ComponentProps<"textarea">, "size"> &
  VariantProps<typeof textareaVariants> &
  PasswordManagerProps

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
      className={textareaVariants({ interactive, bordered, size, className })}
      {...passwordManagerAttributes(allowPasswordManager)}
      {...props}
    />
  )
}

export { Textarea, textareaVariants }
