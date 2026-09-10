import type { ComponentProps } from "react"
import { controlTextClasses } from "../lib/classes"
import { interactiveVariants } from "../lib/interactive"
import { variants, cn, type VariantProps } from "../lib/variants"

const inputVariants = variants({
  extend: interactiveVariants,
  base: `appearance-none min-h-0 w-full self-stretch bg-card text-foreground ${controlTextClasses} pointer-coarse:text-base break-words disabled:text-secondary-foreground/50`,

  variants: {
    size: {
      sm: "px-2 py-1 font-normal rounded-md",
      md: "px-3 py-2 rounded-md",
      lg: "px-4 py-2.5 rounded-lg sm:text-sm",
    },
  },

  defaultVariants: {
    hover: false,
    bordered: true,
    size: "md",
  },
})

type InputProps = Omit<ComponentProps<"input">, "size"> & VariantProps<typeof inputVariants>

function Input({ className, hover, size, ...props }: InputProps) {
  return (
    <input
      className={cn(inputVariants({ hover, size }), "focus:border-ring", className)}
      {...props}
    />
  )
}

export { Input, inputVariants }
