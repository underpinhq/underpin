import { controlTextClasses } from "./classes"
import { interactiveVariants } from "./interactive"
import { cn, variants, type VariantProps } from "./variants"

/** The variant and size a row hands its options, with the defaults filled in. */
export interface SegmentedStyle {
  variant: NonNullable<VariantProps<typeof segmentedVariants>["variant"]>
  size: NonNullable<VariantProps<typeof segmentedVariants>["size"]>
}

/**
 * The row of options with one sliding pill behind the chosen one, shared by `Tabs` and
 * `SegmentedControl`. Each component positions the pill from its own measurements and adds the
 * state classes its primitive emits (`data-active` on a tab, `data-checked` on a radio), so
 * the slots here hold only the shape.
 */
export const segmentedVariants = variants({
  slots: {
    root: "relative inline-flex items-center text-muted-foreground",
    // Positioned from the root's top-left corner rather than centred on it, so a row that
    // wraps onto a second line moves the pill down to the chosen option's line as well as
    // across. 200ms on the `--ease-out-expo` curve: a pill still travelling when the new
    // content lands reads as lag.
    indicator:
      "absolute top-0 left-0 z-0 rounded-md transition-[translate,width,height] duration-200 ease-out-expo",
    item: cn(
      interactiveVariants({ interactive: false }),
      "relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-md font-medium hover:text-foreground",
      // A finger's 40px target, centred on the option and spilling into the row above and
      // below rather than growing the option: a `min-height` here would stretch the pill, and
      // with it the card header the row sits in. Check it on a real phone: a desktop
      // browser's mobile emulation does not match `pointer: coarse`.
      "pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:top-1/2 pointer-coarse:before:h-10 pointer-coarse:before:-translate-y-1/2",
    ),
  },

  variants: {
    variant: {
      // Sized like an `md` Button so it sits flush beside one in a header: the same 13px
      // text, the same `--spacing-control` height, the same outer edge, and a 6px outer
      // radius over a 3px inset (so the inner pill radius is 3px), with 2px between options.
      // Each option fills the track's height, so the pill meets the inset on every side.
      segmented: {
        root: "justify-center gap-0.5 rounded-md bg-card p-[3px] shadow-edge",
        indicator: "rounded-[3px] bg-muted",
        item: ["h-full rounded-[3px] px-2.5", controlTextClasses],
      },
      // Plain pills: no track, no gap and no padding around the row, so the first label sits
      // flush with whatever the row aligns to; the chosen option sits on a soft pill. For
      // in-card view switchers.
      plain: {
        indicator: "bg-muted",
        item: "px-2.5 py-1.5 text-sm",
      },
    },
    // `sm` is a step down for a card header: a 28px track with 12px labels. `xs` fits a
    // control inside a 28px menu row: 24px with its edge, over 18px pills that touch.
    size: {
      md: {},
      sm: {
        indicator: "rounded-sm",
        item: "rounded-sm px-2 py-[3px] text-xs/tight",
      },
      xs: {
        indicator: "rounded-sm",
        item: "h-full rounded-sm px-1.5 text-xs/tight",
      },
    },
  },

  // The track heights and the small track's inset live here: `h-control` is a custom
  // spacing token the class merger can't pair with `h-7`, so setting both on the same slot
  // keeps both, and the inset belongs to the track, not to the size.
  compoundVariants: [
    { variant: "segmented", size: "md", class: { root: "h-control" } },
    { variant: "segmented", size: "sm", class: { root: "h-7 p-0.5" } },
    { variant: "segmented", size: "xs", class: { root: "h-5.5 gap-0 p-0.5" } },
  ],

  defaultVariants: {
    variant: "segmented",
    size: "md",
  },
})
