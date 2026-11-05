import { mergeProps } from "@base-ui/react"
import { useRender } from "@base-ui/react/use-render"
import { Children, isValidElement, type ReactNode } from "react"
import { LoadingIcon } from "../lib/icons"
import { interactiveVariants } from "../lib/interactive"
import { slot } from "../lib/slot"
import { cn, variants, type VariantProps } from "../lib/variants"

/*
 * The fill and the edge are a `::before` layer under the content, so a press can squeeze the
 * surface while the label holds still (a transform on text re-rasterises the glyphs every
 * frame and flickers). The edge is the layer's ring, drawn a pixel outside it like every edge
 * in the library, so it squeezes with the fill. Nothing clips the button, or the ring would
 * be cut off.
 */
const buttonSurfaceClasses = [
  "relative isolate before:absolute before:inset-0 before:-z-10 before:rounded-[inherit]",
  "before:transition-[inset,background-color,box-shadow,opacity] before:duration-150 before:ease-out-expo",
]

// The shared chrome without its edge or cursor, which the button draws on its surface layer
// and gates on `interactive` below.
const buttonInteractiveClasses = interactiveVariants({ interactive: false })

const buttonVariants = variants({
  base: [
    buttonInteractiveClasses,
    "group/button inline-flex items-center justify-center font-medium text-start rounded-md hover:z-10",
    "text-control",
    "disabled:opacity-60 aria-disabled:opacity-60",
    ...buttonSurfaceClasses,
  ],

  variants: {
    variant: {
      // The open look holds while the button's menu or popover is open (Base UI marks the
      // trigger `data-popup-open`), so the trigger reads as the thing that opened it. The same
      // look on hover rides `interactive`, below.
      primary:
        "text-ink-inverse before:bg-ink before:shadow-button-solid data-popup-open:before:opacity-90 data-popup-open:before:shadow-none",
      secondary:
        "before:bg-surface text-ink-secondary data-popup-open:before:bg-fill-subtle data-popup-open:text-ink",
      soft: "before:bg-fill text-ink-secondary data-popup-open:before:bg-fill-strong data-popup-open:text-ink",
      ghost: "text-ink-secondary data-popup-open:before:bg-fill-subtle data-popup-open:text-ink",
    },
    // What the action means, apart from how loud it is. Danger is for a loss: a primary danger
    // button confirms one, a secondary danger button starts one from a page.
    tone: {
      neutral: "",
      danger: "",
    },
    bordered: {
      true: "before:shadow-button data-popup-open:before:shadow-edge",
    },
    // A fixed height and no vertical padding, so a button lines up with the inputs, pickers
    // and triggers beside it whatever it holds: the control scale in `styles.css`.
    size: {
      xs: "h-6 px-2 gap-1 text-xs rounded",
      sm: "h-7 px-2 gap-1.5",
      md: "h-control px-3 gap-1.5",
      lg: "h-9 px-3.5 gap-2 text-sm rounded-lg",
    },
    interactive: {
      // A press insets the surface layer by 1px on every edge while the label holds still, so
      // a wide button squeezes as much as a small one; a percentage scale squeezed in
      // proportion to the size. It goes down at twice the speed it comes back, and the compound
      // variants below take the drop away with it. Rides `interactive`: a disabled control
      // does not answer.
      true: "not-disabled:not-aria-disabled:cursor-pointer aria-disabled:cursor-not-allowed active:not-disabled:not-aria-disabled:before:inset-px active:not-disabled:not-aria-disabled:before:duration-75",
    },
  },

  compoundVariants: [
    // Only a button that does something answers the pointer. A reading drawn as a button, with
    // `interactive` off, keeps its resting look under the cursor.
    {
      variant: "primary",
      interactive: true,
      class:
        "hover:not-aria-disabled:before:opacity-90 active:not-disabled:not-aria-disabled:before:shadow-none",
    },
    {
      bordered: true,
      interactive: true,
      class: "active:not-disabled:not-aria-disabled:before:shadow-edge",
    },
    {
      variant: ["secondary", "ghost"],
      interactive: true,
      class: "hover:not-aria-disabled:before:bg-fill-subtle hover:not-aria-disabled:text-ink",
    },
    {
      variant: "soft",
      interactive: true,
      class: "hover:not-aria-disabled:before:bg-fill-strong hover:not-aria-disabled:text-ink",
    },
    {
      variant: "primary",
      tone: "danger",
      class: "text-danger-on before:bg-danger data-popup-open:before:opacity-90",
    },
    {
      variant: ["secondary", "soft", "ghost"],
      tone: "danger",
      class:
        "text-danger-ink hover:not-aria-disabled:text-danger-ink data-popup-open:text-danger-ink",
    },
  ],

  defaultVariants: {
    variant: "primary",
    tone: "neutral",
    size: "md",
    interactive: true,
  },
})

// A 14px icon, drawn 2px closer to the edge than the text is.
const buttonAffixClasses = "shrink-0 first:-ml-0.5 last:-mr-0.5 [svg]:size-3.5"
// What comes after the label turns over while the button's menu is open, so a chevron points at
// the popup it opened.
const buttonSuffixClasses =
  "transition-[rotate] duration-150 ease-out-expo group-data-popup-open/button:rotate-180"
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
  disabled = false,
  render,
  isPending,
  prefix,
  suffix,
  variant,
  tone,
  size,
  interactive = true,
  bordered,
  ...rest
}: ButtonProps) {
  const square = Children.count(children) === 0
  const affixClasses = square ? buttonSquareAffixClasses : buttonAffixClasses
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
          {slot(prefix && isPending ? <LoadingIcon className="animate-spin" /> : prefix, {
            className: affixClasses,
          })}

          {/* Beside an affix the label fills the row and pushes the suffix to the end. Alone it
              keeps its own width, so the button's `justify-*` places it: centred by default,
              at the start for a `justify-start` row. */}
          {Children.count(children) > 0 &&
            slot(isValidElement(children) ? children : <span>{children}</span>, {
              className: cn(
                "flex-1 truncate only:flex-initial has-[div]:contents",
                buttonPendingClasses,
              ),
            })}

          {slot(suffix, {
            className: cn(affixClasses, buttonSuffixClasses, buttonPendingClasses),
          })}

          {!prefix && !!isPending && (
            <LoadingIcon className="absolute size-[1.25em] animate-spin" />
          )}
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
  // want a submit still say so: `props` spreads last and wins. Only applied when the
  // element really is a <button>, since `type` means something else on an <a> or a <label>.
  const isButton = !render

  return useRender({
    defaultTagName: "button",
    render,
    props: {
      "data-pending": isPending ? true : undefined,
      "data-squeeze": interactive ? "" : undefined,
      ...(isButton && { type: "button" }),
      ...props,
    },
  })
}

export { Button, buttonVariants }
