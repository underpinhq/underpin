import { mergeProps } from "@base-ui/react"
import { useRender } from "@base-ui/react/use-render"
import { Children, isValidElement, type ReactNode } from "react"
import { buttonIconSizes } from "../../lib/button-icon"
import { LoadingIcon } from "../../lib/icons"
import { interactiveVariants } from "../../lib/interactive"
import { slot } from "../../lib/slot"
import { cn, variants, type VariantProps } from "../../lib/variants"

const buttonInteractiveClasses = interactiveVariants({ interactive: false })

// Keep the original top pixel clickable with `::after` when a press moves the button down.
const buttonPressClasses = [
  "ui-pressed:ui-standalone:duration-75 ui-pressed:ui-standalone:translate-y-px",
  "ui-pressed:ui-standalone:after:absolute ui-pressed:ui-standalone:after:inset-x-0 ui-pressed:ui-standalone:after:-top-0.5 ui-pressed:ui-standalone:after:h-0.5",
].join(" ")

const buttonVariants = variants({
  base: [
    buttonInteractiveClasses,
    // Keep focus outlines above neighbouring buttons.
    "group/button inline-flex items-center justify-center font-medium text-start rounded-md hover:z-10 focus-visible:z-10",
    "text-control",
    "relative transition-[color,background-color,border-color,box-shadow,translate] duration-150 ease-out-expo",
  ],

  variants: {
    variant: {
      // Use `aria-expanded` because tooltips also set `data-popup-open`.
      primary:
        "bg-ink text-ink-inverse shadow-resting aria-expanded:bg-ink/90 aria-expanded:shadow-none",
      secondary:
        "bg-surface text-ink-secondary aria-expanded:bg-fill-subtle aria-expanded:text-ink",
      soft: "bg-fill text-ink-secondary aria-expanded:bg-fill-strong aria-expanded:text-ink",
      ghost: "text-ink-secondary aria-expanded:bg-fill-subtle aria-expanded:text-ink",
    },
    tone: {
      neutral: "",
      danger: "",
    },
    bordered: {
      true: "border border-edge-strong shadow-resting aria-expanded:ui-standalone:border-edge-solid aria-expanded:ui-standalone:shadow-none",
    },
    size: {
      xs: "h-6 px-2 gap-1 text-xs rounded",
      sm: "h-7 px-2 gap-1.5",
      md: "h-control px-3 gap-1.5",
      lg: "h-9 px-3.5 gap-2 text-sm rounded-lg",
    },
    interactive: {
      true: "not-disabled:not-aria-disabled:cursor-pointer aria-disabled:cursor-not-allowed",
    },
  },

  compoundVariants: [
    // Keep disabled borders opaque so grouped buttons share an even edge.
    {
      variant: ["secondary", "soft", "ghost"],
      class: [
        "not-data-pending:disabled:*:opacity-50 not-data-pending:disabled:ui-standalone:shadow-none",
        "aria-disabled:*:opacity-50 aria-disabled:ui-standalone:shadow-none",
      ],
    },
    {
      variant: "primary",
      class: [
        "not-data-pending:disabled:bg-fill not-data-pending:disabled:text-ink-muted not-data-pending:disabled:shadow-none",
        "aria-disabled:bg-fill aria-disabled:text-ink-muted aria-disabled:shadow-none",
      ],
    },
    {
      variant: "primary",
      interactive: true,
      class: ["hover:not-disabled:not-aria-disabled:bg-ink/90", buttonPressClasses],
    },
    {
      variant: ["secondary", "ghost"],
      interactive: true,
      class:
        "hover:not-disabled:not-aria-disabled:bg-fill-subtle hover:not-disabled:not-aria-disabled:text-ink",
    },
    {
      bordered: true,
      interactive: true,
      class: [
        "hover:ui-standalone:not-disabled:not-aria-disabled:border-edge-solid",
        buttonPressClasses,
      ],
    },
    {
      variant: "soft",
      interactive: true,
      class:
        "hover:not-disabled:not-aria-disabled:bg-fill-strong hover:not-disabled:not-aria-disabled:text-ink",
    },
    {
      variant: "primary",
      tone: "danger",
      class:
        "bg-danger text-danger-on hover:not-disabled:not-aria-disabled:bg-danger/90 aria-expanded:bg-danger/90",
    },
    {
      variant: ["secondary", "soft", "ghost"],
      tone: "danger",
      class:
        "text-danger-ink hover:not-disabled:not-aria-disabled:text-danger-ink aria-expanded:text-danger-ink",
    },
  ],

  defaultVariants: {
    variant: "primary",
    tone: "neutral",
    size: "md",
    interactive: true,
  },
})

const buttonSquareClasses = "px-0 aspect-square"

function affixClasses(element: ReactNode, size: keyof typeof buttonIconSizes, square: boolean) {
  const props = isValidElement<{ size?: unknown; width?: unknown; height?: unknown }>(element)
    ? element.props
    : undefined
  return cn(
    "shrink-0",
    !square && "first:-ms-0.5 last:-me-0.5",
    props?.size == null && props?.width == null && props?.height == null && buttonIconSizes[size],
  )
}

const buttonPendingClasses = "group-data-pending/button:text-transparent"

export type ButtonProps = Omit<useRender.ComponentProps<"button">, "size" | "prefix"> &
  VariantProps<typeof buttonVariants> & {
    /** Disables the button and replaces the leading icon or label with a spinner. */
    isPending?: boolean

    prefix?: ReactNode

    suffix?: ReactNode
  }

/** Use `type="submit"` to submit forms. Give icon-only buttons an accessible name. */
function Button({
  children,
  className,
  disabled = false,
  render,
  isPending,
  prefix,
  suffix,
  variant,
  tone,
  size = "md",
  interactive = true,
  bordered,
  ...rest
}: ButtonProps) {
  // `toArray` skips conditional labels that render as `false` or `null`.
  const square = Children.toArray(children).length === 0
  const leading = prefix && isPending ? <LoadingIcon className="animate-spin" /> : prefix
  const props = mergeProps<"button">(
    {
      disabled: disabled || isPending,
      "aria-busy": isPending ? true : undefined,
      className: buttonVariants({
        variant,
        tone,
        size,
        interactive,
        bordered: bordered ?? variant === "secondary",
        className: cn(square && buttonSquareClasses, className),
      }),
      children: (
        <>
          {/* Keep the spinner first so the suffix still matches `last:`. */}
          {!prefix && !!isPending && (
            <LoadingIcon className={cn("absolute animate-spin", buttonIconSizes[size])} />
          )}

          {slot(leading, { className: affixClasses(leading, size, square) })}

          {!square &&
            slot(isValidElement(children) ? children : <span>{children}</span>, {
              className: cn(
                "truncate has-[div]:contents",
                suffix && "flex-1",
                !prefix && buttonPendingClasses,
              ),
            })}

          {slot(suffix, {
            className: cn(affixClasses(suffix, size, square), buttonPendingClasses),
          })}
        </>
      ),
    },
    rest,
  )

  // A custom render target may interpret `type` differently.
  const isButton = !render

  return useRender({
    defaultTagName: "button",
    render,
    props: {
      "data-pending": isPending ? true : undefined,
      ...(isButton && { type: "button" }),
      ...props,
    },
  })
}

export { Button, buttonVariants }
