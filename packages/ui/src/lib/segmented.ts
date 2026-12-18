import { type RefObject, useLayoutEffect, useRef } from "react"
import { interactiveVariants } from "./interactive"
import { cn, variants, type VariantProps } from "./variants"

export interface SegmentedStyle {
  variant: NonNullable<VariantProps<typeof segmentedVariants>["variant"]>
  size: NonNullable<VariantProps<typeof segmentedVariants>["size"]>
}

export const segmentedVariants = variants({
  slots: {
    root: "relative inline-flex items-center text-ink-muted",
    // Measure from the top left so the indicator follows options onto wrapped lines.
    indicator:
      "absolute top-0 left-0 z-0 rounded-md transition-[translate,width,height] duration-200 ease-out-expo",
    item: cn(
      interactiveVariants({ interactive: false }),
      "relative z-10 inline-flex items-center justify-center whitespace-nowrap font-medium",
      "hover:text-ink",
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
      },
      plain: {
        root: "gap-0.5",
        indicator: "rounded-md bg-fill",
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
      class: { root: "rounded-sm", indicator: "rounded-xs", item: "h-5 rounded-xs" },
    },
  ],

  defaultVariants: {
    variant: "segmented",
    size: "md",
  },
})

export const SEGMENTED_INDICATOR_BOX =
  "hidden h-(--indicator-height) w-(--indicator-width) translate-x-(--indicator-left) translate-y-(--indicator-top) in-data-measured:block"

// Show the checked option before the first measurement to avoid a flash.
export const SEGMENTED_UNMEASURED_KEY =
  "[&:not([data-measured])_[data-checked]]:bg-overlay [&:not([data-measured])_[data-checked]]:shadow-resting [&:not([data-measured])_[data-checked]]:outline [&:not([data-measured])_[data-checked]]:-outline-offset-1 [&:not([data-measured])_[data-checked]]:outline-edge"

function measure(root: HTMLElement) {
  const checked = root.querySelector<HTMLElement>(
    '[role="radio"][data-checked], [role="menuitemradio"][data-checked]',
  )

  root.style.setProperty("--indicator-left", `${checked?.offsetLeft ?? 0}px`)
  root.style.setProperty("--indicator-top", `${checked?.offsetTop ?? 0}px`)
  root.style.setProperty("--indicator-width", `${checked?.offsetWidth ?? 0}px`)
  root.style.setProperty("--indicator-height", `${checked?.offsetHeight ?? 0}px`)
  root.dataset.measured = ""
}

/** Attach the ref to the row to track the checked option as the selection or row size changes. */
export function useSegmentedIndicator(value: unknown): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (ref.current) measure(ref.current)
  }, [value])

  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return

    const observer = new ResizeObserver(() => measure(root))
    observer.observe(root)

    return () => observer.disconnect()
  }, [])

  return ref
}
