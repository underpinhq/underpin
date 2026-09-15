import { variants } from "./variants"

/**
 * Shared chrome for every interactive surface (buttons, inputs, select triggers, switches,
 * tabs): a 1px border (transparent at rest so bordered and borderless siblings share a box),
 * a snappy color transition, a pointer cursor when `hover`, and a stronger border on hover
 * when `bordered`. Components layer their own fill and text colors on top with `cn`.
 *
 * Focus is not a variant: every focusable element gets the one keyboard ring from
 * `styles.css` (`:focus-visible`), so there is nothing to opt into here.
 */
export const interactiveVariants = variants({
  base: "border border-transparent transition-[color,background-color,border-color,opacity,filter] duration-75 ease-out",

  variants: {
    hover: {
      true: "not-disabled:cursor-pointer",
    },
    bordered: {
      true: "border-border",
    },
  },

  compoundVariants: [{ hover: true, bordered: true, class: "hover:not-disabled:border-ring" }],

  defaultVariants: {
    hover: true,
  },
})
