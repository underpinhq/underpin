import type { ComponentProps, ReactNode } from "react"
import { InputPrefixFrame } from "../lib/input-prefix"
import { interactiveVariants } from "../lib/interactive"
import { cn, variants, type VariantProps } from "../lib/variants"

const inputVariants = variants({
  extend: interactiveVariants,
  // A field is an opening in its card: its own ground, white in light and a tone under the card
  // in dark, behind a stronger edge than the card's. Disabled, it fills in and keeps its value
  // readable, so a value never reads as an empty field's placeholder.
  base: [
    "appearance-none min-h-0 w-full self-stretch border border-edge-strong bg-field text-ink break-words disabled:bg-fill-subtle disabled:text-ink-secondary aria-disabled:bg-fill-subtle aria-disabled:text-ink-secondary",
    "text-control",
  ],

  variants: {
    // A field without an edge keeps a transparent border, so it stays the same box.
    bordered: {
      false: "border-transparent",
    },
    // Padding and the border around one line put a field on the control scale, so it is as tall
    // as a button of the same size: 28, 32 and 36px. A textarea shares the padding and grows by
    // lines.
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

/**
 * Attributes that keep password managers off a field. 1Password, LastPass and Bitwarden all
 * decorate a field they read as a credential (an inline button over the text, and an offer to
 * save what was typed once the form submits), and nearly every field in a product is a name, a
 * domain, a note or a third party's secret, none of which belong in a vault. So a field blocks
 * them unless it says otherwise: only a sign-in or register field passes
 * `allowPasswordManager`, since a manager filling those is the point of having one.
 */
export const NO_PASSWORD_MANAGER = {
  "data-1p-ignore": true,
  "data-lpignore": "true",
  "data-bwignore": true,
} as const

export interface PasswordManagerProps {
  /** Lets password managers fill the field. Only a credential field sets it. */
  allowPasswordManager?: boolean
}

export function passwordManagerAttributes(allowPasswordManager = false) {
  return allowPasswordManager ? undefined : NO_PASSWORD_MANAGER
}

// The prefix starts where the value would, at the field's own start padding for each size (in
// spacing steps, for the frame's width estimate), and in the value's text size.
const PREFIX_LAYOUT = {
  sm: { inset: 2, className: "ps-2 text-control" },
  md: { inset: 3, className: "ps-3 text-control" },
  lg: { inset: 3.5, className: "ps-3.5 text-sm" },
} as const

// An icon prefix sits where the text would start, in the search field's muted 14px, and the
// value starts past it by the same gap the search field keeps.
const ICON_LAYOUT = {
  sm: { icon: "start-2", input: "ps-7" },
  md: { icon: "start-3", input: "ps-8.5" },
  lg: { icon: "start-3.5", input: "ps-9" },
} as const

type InputProps = Omit<ComponentProps<"input">, "size" | "prefix"> &
  VariantProps<typeof inputVariants> &
  PasswordManagerProps & {
    /**
     * Fixed text before the value, inside the field's box and in the muted ink: the part of a URL
     * a slug field does not edit ("dirstarter.com/blog/"). Or an icon, drawn as the search
     * field's: a link or globe glyph before a URL. A click on either reaches the input, which
     * runs under it, so the field focuses and draws its own ring.
     */
    prefix?: ReactNode
  }

function Input({
  className,
  interactive,
  bordered,
  size,
  allowPasswordManager,
  prefix,
  ...props
}: InputProps) {
  // A number is text too ("+48" written as 48), never an icon.
  const text = typeof prefix === "string" || typeof prefix === "number" ? String(prefix) : undefined
  const icon = prefix && !text ? prefix : undefined
  const iconLayout = ICON_LAYOUT[size ?? "md"]

  const input = (
    <input
      className={inputVariants({
        interactive,
        bordered,
        size,
        // 2px between a text prefix and the value, so the two never touch.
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

  // A text prefix is measured in the browser, so its frame is a client part; the input itself
  // stays server-rendered markup.
  return (
    <InputPrefixFrame prefix={text} {...PREFIX_LAYOUT[size ?? "md"]}>
      {input}
    </InputPrefixFrame>
  )
}

export { Input, inputVariants }
