import type { ComponentProps, ReactNode } from "react"
import { InputPrefixFrame } from "../../lib/input-prefix"
import { interactiveVariants } from "../../lib/interactive"
import { cn, variants, type VariantProps } from "../../lib/variants"

const inputVariants = variants({
  extend: interactiveVariants,
  base: [
    "appearance-none min-h-0 w-full self-stretch border border-edge-strong bg-field text-ink break-words disabled:bg-fill-subtle disabled:text-ink-secondary aria-disabled:bg-fill-subtle aria-disabled:text-ink-secondary",
    "text-control",
  ],

  variants: {
    // A transparent border preserves the field's dimensions.
    bordered: {
      false: "border-transparent",
    },
    // Match button heights of 28, 32 and 36px. Textarea compensates for its own line height.
    size: {
      sm: "px-2 py-1.25 font-normal rounded-md",
      md: "px-3 py-1.75 rounded-md",
      lg: "px-3.5 py-1.75 rounded-lg text-sm",
    },
  },

  defaultVariants: {
    interactive: false,
    bordered: true,
    size: "md",
  },
})

/** Asks 1Password, LastPass and Bitwarden to ignore non-credential fields. */
export const NO_PASSWORD_MANAGER = {
  "data-1p-ignore": true,
  "data-lpignore": "true",
  "data-bwignore": true,
} as const

export interface PasswordManagerProps {
  /** Enable for credentials so password managers can fill the field. */
  allowPasswordManager?: boolean
}

export function passwordManagerAttributes(allowPasswordManager = false) {
  return allowPasswordManager ? undefined : NO_PASSWORD_MANAGER
}

// Keep the initial width estimate in spacing units aligned with each size's start padding.
const PREFIX_LAYOUT = {
  sm: { inset: 2, className: "ps-2 text-control" },
  md: { inset: 3, className: "ps-3 text-control" },
  lg: { inset: 3.5, className: "ps-3.5 text-sm" },
} as const

// Matches `SearchInput`'s icon inset.
const ICON_LAYOUT = {
  sm: { icon: "start-2", input: "ps-7" },
  md: { icon: "start-3", input: "ps-8.5" },
  lg: { icon: "start-3.5", input: "ps-9" },
} as const

type InputProps = Omit<ComponentProps<"input">, "size" | "prefix"> &
  VariantProps<typeof inputVariants> &
  PasswordManagerProps & {
    /** Fixed text or icon before the editable value. Clicking the prefix focuses the input. */
    prefix?: ReactNode
  }

/** Accepts one line of text with an optional prefix. Set `allowPasswordManager` for credentials. */
function Input({
  className,
  interactive,
  bordered,
  size,
  allowPasswordManager,
  prefix,
  ...props
}: InputProps) {
  const text = typeof prefix === "string" || typeof prefix === "number" ? String(prefix) : undefined
  const icon = prefix && !text ? prefix : undefined
  const iconLayout = ICON_LAYOUT[size ?? "md"]

  const input = (
    <input
      className={inputVariants({
        interactive,
        bordered,
        size,
        className: cn(
          text && "ps-[calc(var(--input-prefix)+2px)]",
          icon && iconLayout.input,
          className,
        ),
      })}
      {...passwordManagerAttributes(allowPasswordManager)}
      {...props}
    />
  )

  if (icon) {
    return (
      <div className="relative flex w-full self-stretch">
        {input}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-1/2 flex -translate-y-1/2 text-ink-muted [&_svg]:size-3.5",
            iconLayout.icon,
          )}
        >
          {icon}
        </span>
      </div>
    )
  }

  if (!text) return input

  return (
    <InputPrefixFrame prefix={text} {...PREFIX_LAYOUT[size ?? "md"]}>
      {input}
    </InputPrefixFrame>
  )
}

export { Input, inputVariants }
