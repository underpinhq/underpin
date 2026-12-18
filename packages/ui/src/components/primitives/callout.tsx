import type { ComponentProps, ReactNode } from "react"
import type { IconComponent } from "../../lib/icon"
import { AlertCircleIcon, AlertIcon, CheckCircleIcon, InfoIcon } from "../../lib/icons"
import { slot } from "../../lib/slot"
import type { Tone } from "../../lib/tone"
import { cn, variants, type VariantProps } from "../../lib/variants"
import { Stack } from "./stack"

const calloutVariants = variants({
  base: "w-full gap-x-2.5 rounded-lg px-3.5 py-3 text-ink",

  variants: {
    tone: {
      neutral: "border bg-fill",
      warning: "border border-warning-edge bg-warning-subtle",
      success: "border border-success-edge bg-success-subtle",
      danger: "border border-danger-edge bg-danger-subtle",
    },
  },

  defaultVariants: {
    tone: "neutral",
  },
})

const calloutIconVariants = variants({
  base: "mt-px size-4 shrink-0 self-start",

  variants: {
    tone: {
      neutral: "text-ink-muted",
      warning: "text-warning-ink",
      success: "text-success-ink",
      danger: "text-danger-ink",
    },
  },

  defaultVariants: {
    tone: "neutral",
  },
})

// A live role on initial render can announce the same message twice.
const calloutRoles = {
  off: "note",
  polite: "status",
  assertive: "alert",
} as const

const calloutIcons: Record<Tone, IconComponent> = {
  neutral: InfoIcon,
  warning: AlertIcon,
  success: CheckCircleIcon,
  danger: AlertCircleIcon,
}

type CalloutProps = Omit<ComponentProps<typeof Stack>, "prefix" | "suffix"> &
  VariantProps<typeof calloutVariants> & {
    /** Renders one paragraph with `CalloutText`. Children take precedence. */
    message?: string

    /** Defaults to the tone’s icon. */
    prefix?: ReactNode

    suffix?: ReactNode

    /**
     * Use `polite` for confirmations and `assertive` for urgent errors. Omit for messages visible
     * on page load.
     */
    live?: "polite" | "assertive"
  }

/** Highlights a note, warning or result alongside the content it concerns. */
function Callout({
  message,
  children,
  className,
  tone,
  prefix,
  suffix,
  live,
  ...props
}: CalloutProps) {
  const ToneIcon = calloutIcons[tone ?? "neutral"]

  return (
    <Stack
      size="sm"
      wrap={false}
      role={calloutRoles[live ?? "off"]}
      className={calloutVariants({ tone, className })}
      {...props}
    >
      {slot(prefix ?? <ToneIcon />, { className: calloutIconVariants({ tone }) })}
      {children ?? (message != null && <CalloutText>{message}</CalloutText>)}
      {slot(suffix, { className: "shrink-0 self-center" })}
    </Stack>
  )
}

function CalloutText({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-copy font-medium", className)} {...props} />
}

export { Callout, CalloutText }
