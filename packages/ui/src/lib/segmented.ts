import { interactiveVariants } from "./interactive"
import { cn, variants, type VariantProps } from "./variants"

export interface SegmentedStyle {
  variant: NonNullable<VariantProps<typeof segmentedVariants>["variant"]>
  size: NonNullable<VariantProps<typeof segmentedVariants>["size"]>
}

export const segmentedVariants = variants({
  slots: {
    root: "relative inline-flex items-center text-ink-muted [anchor-scope:--segmented-option]",
    indicator:
      "absolute top-0 left-0 z-0 rounded-md transition-[translate,width,height] duration-200 ease-out-expo",
    item: cn(
      interactiveVariants({ interactive: false }),
      "relative z-10 inline-flex items-center justify-center whitespace-nowrap font-medium",
      "hover:text-ink data-checked:[anchor-name:--segmented-option]",
      // Extend the touch target without changing the row height.
      "pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:top-1/2 pointer-coarse:before:h-10 pointer-coarse:before:-translate-y-1/2",
    ),
  },

  variants: {
    variant: {
      // The key sits 2px inside the track, with corners one step smaller so they stay concentric.
      segmented: {
        root: "rounded-md bg-well p-0.5",
        indicator: "rounded-sm border border-edge bg-overlay shadow-resting",
        item: "not-supports-[anchor-scope:all]:data-checked:bg-overlay not-supports-[anchor-scope:all]:data-checked:shadow-resting not-supports-[anchor-scope:all]:data-checked:not-focus-visible:outline not-supports-[anchor-scope:all]:data-checked:not-focus-visible:-outline-offset-1 not-supports-[anchor-scope:all]:data-checked:not-focus-visible:outline-edge",
      },
      plain: {
        root: "gap-0.5",
        indicator: "rounded-md bg-fill",
        item: "not-supports-[anchor-scope:all]:data-checked:bg-fill",
      },
    },
    size: {
      md: { item: "h-control rounded-md px-2.5 text-control" },
      sm: { item: "h-7 rounded-md px-2 text-control" },
      xs: { root: "rounded", indicator: "rounded", item: "h-6 rounded px-1.5 text-xs" },
    },
    icon: {
      true: { item: "aspect-square px-0 [&_svg]:size-3.5" },
    },
  },

  compoundVariants: [
    { size: "xs", icon: true, class: { item: "[&_svg]:size-3" } },
    // The track keeps the size's height, so the key inside it is 4px shorter.
    { variant: "segmented", size: "md", class: { item: "h-7 rounded-sm" } },
    { variant: "segmented", size: "sm", class: { item: "h-6 rounded-sm" } },
    {
      variant: "segmented",
      size: "xs",
      class: { indicator: "rounded-xs", item: "h-5 rounded-xs" },
    },
  ],

  defaultVariants: {
    variant: "segmented",
    size: "md",
  },
})

/** Pins the indicator to the checked option. Without `anchor-scope`, the option draws it instead. */
export const SEGMENTED_ANCHORED_INDICATOR =
  "inset-[anchor(inside)] [position-anchor:--segmented-option] transition-[inset] not-supports-[anchor-scope:all]:hidden"
