import { variants } from "./variants"

// Keep pointer events on `aria-disabled` controls so their tooltips can explain why. The shared
// focus ring in `tokens.css` applies to every control.
export const interactiveVariants = variants({
  base: "transition-[color,background-color,border-color,box-shadow,opacity,filter] duration-75 ease-out aria-invalid:border-danger aria-invalid:focus:border-danger",

  variants: {
    interactive: {
      true: "not-disabled:not-aria-disabled:cursor-pointer aria-disabled:cursor-not-allowed",
    },
    bordered: {
      true: "border border-edge-strong hover:not-disabled:not-aria-disabled:not-aria-invalid:border-edge-solid",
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
