import { variants } from "./variants"

/**
 * Shared chrome for every interactive surface (buttons, inputs, select triggers, switches,
 * tabs): a snappy colour transition, a pointer cursor when `interactive`, and, when `bordered`,
 * the 1px edge with the subtle fill under the pointer. The edge stays as it is on hover, as on
 * a button: the fill alone carries the hover. The edge is a ring outside the box
 * (`shadow-edge`), never a border, like every edge in the library: it takes no layout space,
 * so a bordered and a borderless control of the same size are the same box, and a control
 * lines up edge to edge with the card beside it. Components layer their own fill and text
 * colours on top with `cn`. An `aria-disabled` control keeps the pointer for its reason's
 * tooltip, so it shows the not-allowed cursor and no hover fill.
 *
 * Focus is not a variant: every focusable element gets the one focus ring from `styles.css`
 * (`:focus-visible`), so there is nothing to opt into here. An invalid control
 * (`aria-invalid`, set by a form field with an error) turns its edge to the danger tone and
 * keeps it while focused, so the field the message belongs to reads at a glance.
 */
export const interactiveVariants = variants({
  base: "transition-[color,background-color,box-shadow,opacity,filter] duration-75 ease-out aria-invalid:shadow-edge-invalid aria-invalid:focus:shadow-edge-invalid",

  variants: {
    interactive: {
      true: "not-disabled:not-aria-disabled:cursor-pointer aria-disabled:cursor-not-allowed",
    },
    bordered: {
      true: "shadow-edge",
    },
  },

  compoundVariants: [
    {
      interactive: true,
      bordered: true,
      class: "hover:not-disabled:not-aria-disabled:bg-fill-subtle",
    },
  ],

  defaultVariants: {
    interactive: true,
  },
})
