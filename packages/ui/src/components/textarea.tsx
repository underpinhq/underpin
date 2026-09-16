import type { ComponentProps } from "react"
import { cn, type VariantProps } from "../lib/variants"
import { inputVariants } from "./input"

type TextareaProps = Omit<ComponentProps<"textarea">, "size"> & VariantProps<typeof inputVariants>

function Textarea({ className, hover, size, ...props }: TextareaProps) {
  return (
    <textarea
      className={inputVariants({
        hover,
        size,
        className: cn("leading-normal resize-none field-sizing-content", className),
      })}
      {...props}
    />
  )
}

export { Textarea }
