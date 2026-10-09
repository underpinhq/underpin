import { type ComponentProps, type ReactNode, useId } from "react"
import { slot } from "../lib/slot"
import { cn, variants, type VariantProps } from "../lib/variants"
import { Stack } from "./stack"

const calloutVariants = variants({
  // The edge is a ring outside the box, in the tone at 30%, like every edge in the library.
  base: "w-full gap-x-2.5 rounded-lg px-3.5 py-3 text-foreground",

  variants: {
    variant: {
      soft: "bg-muted shadow-edge",
      warning:
        "bg-warning-subtle shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-warning-foreground)_30%,transparent)]",
      success:
        "bg-success-subtle shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-success-foreground)_30%,transparent)]",
      danger:
        "bg-danger-subtle shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-danger-foreground)_30%,transparent)]",
    },
  },

  defaultVariants: {
    variant: "soft",
  },
})

/** The glyph carries the tone on its own, so the words beside it stay in the page's ink. */
const calloutIconVariants = variants({
  base: "mt-0.5 size-4 shrink-0 self-start",

  variants: {
    variant: {
      soft: "text-muted-foreground",
      warning: "text-warning-foreground",
      success: "text-success-foreground",
      danger: "text-danger-foreground",
    },
  },

  defaultVariants: {
    variant: "soft",
  },
})

type CalloutVariant = "soft" | "warning" | "success" | "danger"

/**
 * The role for each way a callout is announced. A callout on screen from the start is a note
 * whatever its tone: a live role there would interrupt a screen reader on page load and read the
 * callout twice. Only a callout that appears in answer to an action is live.
 */
const calloutRoles = {
  off: "note",
  polite: "status",
  assertive: "alert",
} as const

const calloutDisc = <circle cx="12" cy="12" r="10" />

/**
 * The tone glyph: a solid disc or triangle with its mark cut out of it, so the mark shows
 * whatever the callout is filled with rather than a colour that would have to be kept in
 * step with the fill. Drawn on a 24px grid and rendered at 16px.
 */
const calloutGlyphs: Record<CalloutVariant, { body: ReactNode; mark: ReactNode }> = {
  soft: {
    body: calloutDisc,
    mark: (
      <>
        <circle cx="12" cy="7.9" r="1.2" fill="black" />
        <rect x="10.9" y="10.7" width="2.2" height="6.5" rx="1.1" fill="black" />
      </>
    ),
  },
  warning: {
    body: (
      <path
        d="M12 4.2 21 19.2H3L12 4.2Z"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    ),
    mark: (
      <>
        <rect x="10.9" y="9.8" width="2.2" height="4.9" rx="1.1" fill="black" />
        <circle cx="12" cy="16.9" r="1.2" fill="black" />
      </>
    ),
  },
  success: {
    body: calloutDisc,
    mark: (
      <path
        d="M7.7 12.5l2.9 2.9 5.8-6.3"
        fill="none"
        stroke="black"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  danger: {
    body: calloutDisc,
    mark: (
      <>
        <rect x="10.9" y="6.6" width="2.2" height="7.6" rx="1.1" fill="black" />
        <circle cx="12" cy="16.9" r="1.2" fill="black" />
      </>
    ),
  },
}

interface CalloutGlyphProps extends ComponentProps<"svg"> {
  variant: CalloutVariant
}

function CalloutGlyph({ variant, ...props }: CalloutGlyphProps) {
  const maskId = useId()
  const { body, mark } = calloutGlyphs[variant]

  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      {/* A mask paints in luminance rather than in colour: white keeps the body, black cuts
          the mark out of it. Neither value is a palette choice. */}
      <mask id={maskId}>
        <rect width="24" height="24" fill="white" />
        {mark}
      </mask>
      <g mask={`url(#${maskId})`}>{body}</g>
    </svg>
  )
}

type CalloutProps = Omit<ComponentProps<typeof Stack>, "prefix" | "suffix"> &
  VariantProps<typeof calloutVariants> & {
    /** The slot to be rendered before the content. Defaults to the tone's own glyph. */
    prefix?: ReactNode

    /** The slot to be rendered after the content, such as a single trailing link. */
    suffix?: ReactNode

    /**
     * Announces the callout when it appears, for one shown in answer to an action: `assertive`
     * for a failure, `polite` for a confirmation. Leave it off for a callout that renders with
     * the page.
     */
    live?: "polite" | "assertive"
  }

function Callout({ children, className, variant, prefix, suffix, live, ...props }: CalloutProps) {
  const tone = variant ?? "soft"

  return (
    <Stack
      size="sm"
      wrap={false}
      role={calloutRoles[live ?? "off"]}
      className={calloutVariants({ variant, className })}
      {...props}
    >
      {slot(prefix ?? <CalloutGlyph variant={tone} />, {
        className: calloutIconVariants({ variant }),
      })}
      {children}
      {slot(suffix, { className: "shrink-0 self-center" })}
    </Stack>
  )
}

function CalloutText({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn("text-(length:--text-control) font-medium leading-normal", className)}
      {...props}
    />
  )
}

export { Callout, CalloutText }
