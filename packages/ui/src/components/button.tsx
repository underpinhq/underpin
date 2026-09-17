import { mergeProps } from "@base-ui/react"
import { useRender } from "@base-ui/react/use-render"
import { Children, isValidElement, type ReactNode } from "react"
import { controlTextClasses } from "../lib/classes"
import { LoaderIcon } from "../lib/icons"
import { interactiveVariants } from "../lib/interactive"
import { slot } from "../lib/slot"
import { cn, variants, type VariantProps } from "../lib/variants"

const buttonVariants = variants({
  extend: interactiveVariants,
  base: [
    `group/button inline-flex items-center justify-center font-medium ${controlTextClasses} text-start rounded-md overflow-clip select-none hover:z-10`,
    "disabled:opacity-60 disabled:pointer-events-none aria-disabled:opacity-60 aria-disabled:pointer-events-none",
  ],

  variants: {
    variant: {
      primary: "text-background bg-foreground hover:opacity-90",
      secondary: "bg-card text-secondary-foreground hover:bg-muted hover:text-foreground",
      soft: "bg-muted text-secondary-foreground hover:bg-muted/75 hover:text-foreground",
      ghost: "text-secondary-foreground hover:bg-muted hover:text-foreground",
      danger: "bg-danger text-danger-on hover:bg-danger/90",
    },
    // A fixed height and no vertical padding, so a button lines up with the inputs and
    // triggers beside it whatever it holds. `md` is the control height; `sm` fits inside a
    // 30px row.
    size: {
      sm: "h-7 px-2 gap-1.5",
      md: "h-control px-3 gap-1.5",
    },
  },

  defaultVariants: {
    variant: "primary",
    size: "md",
    hover: true,
  },
})

// A 14px icon, drawn 2px closer to the edge than the text is.
const buttonAffixClasses = "shrink-0 first:-ml-0.5 last:-mr-0.5 [svg]:size-3.5"
// Nothing but an icon: a square of the button's height, the icon centred in it.
const buttonSquareClasses = "px-0 aspect-square"
const buttonSquareAffixClasses = "shrink-0 [svg]:size-3.5"

/** Hidden while the button is pending, so only the spinner reads as content. */
const buttonPendingClasses = "group-data-pending/button:text-transparent"

export type ButtonProps = Omit<useRender.ComponentProps<"button">, "size" | "prefix"> &
  VariantProps<typeof buttonVariants> & {
    /**
     * If set to `true`, the button will be rendered in the pending state.
     */
    isPending?: boolean

    /** The slot to be rendered before the label. */
    prefix?: ReactNode

    /** The slot to be rendered after the label. */
    suffix?: ReactNode
  }

function Button({
  children,
  className,
  disabled,
  render,
  isPending,
  prefix,
  suffix,
  variant,
  size,
  hover = true,
  bordered,
  ...rest
}: ButtonProps) {
  const square = Children.count(children) === 0
  const affixClasses = square ? buttonSquareAffixClasses : buttonAffixClasses
  const props = mergeProps<"button">(
    {
      disabled: disabled || isPending,
      "aria-busy": isPending || undefined,
      className: buttonVariants({
        variant,
        size,
        hover,
        bordered: bordered ?? variant === "secondary",
        className: cn(square && buttonSquareClasses, className),
      }),
      children: (
        <>
          {slot(prefix && isPending ? <LoaderIcon className="animate-spin" /> : prefix, {
            className: affixClasses,
          })}

          {Children.count(children) > 0 &&
            slot(isValidElement(children) ? children : <span>{children}</span>, {
              className: cn(
                "flex-1 truncate only:text-center has-[div]:contents",
                buttonPendingClasses,
              ),
            })}

          {slot(suffix, { className: cn(affixClasses, buttonPendingClasses) })}

          {!prefix && !!isPending && <LoaderIcon className="absolute size-[1.25em] animate-spin" />}
        </>
      ),
    },
    rest,
  )

  // `data-pending` drives the label and suffix fade; it sits outside `mergeProps`, whose
  // button props type has no room for a custom data attribute.
  //
  // `type` defaults to "button", not HTML's "submit": a Button inside a <form> that never
  // meant to submit it (a dialog's X, a search field's clear) otherwise does. Callers that
  // want a submit still say so — `props` spreads last and wins. Only applied when the
  // element really is a <button>, since `type` means something else on an <a> or a <label>.
  const isButton = !render

  return useRender({
    defaultTagName: "button",
    render,
    props: {
      "data-pending": isPending || undefined,
      ...(isButton && { type: "button" }),
      ...props,
    },
  })
}

export { Button, buttonVariants }
