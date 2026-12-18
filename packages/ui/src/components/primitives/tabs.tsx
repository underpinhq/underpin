"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { type ComponentProps, createContext, memo, use, useRef } from "react"
import { useChoiceScroll } from "../../lib/choice-scroll"
import { interactiveVariants } from "../../lib/interactive"
import { mergeClassName } from "../../lib/merge-class-name"
import { type SegmentedStyle, segmentedVariants } from "../../lib/segmented"
import { cn, variants, type VariantProps } from "../../lib/variants"

/** Switches between related panels. Match each `TabsTrigger` to a `TabsPanel` by `value`. */
const Tabs = TabsPrimitive.Root

/** Shows the active tab’s content and takes its accessible name from the trigger. */
const TabsPanel = TabsPrimitive.Panel

type TabsVariant = SegmentedStyle["variant"] | "underline"

interface TabsStyle {
  variant: TabsVariant
  size: SegmentedStyle["size"]
}

const TabsVariantContext = createContext<TabsStyle>({
  variant: "segmented",
  size: "md",
})

const UNDERLINE_CLASSES = {
  // Leave room for the focus ring inside the horizontal scroll area.
  root: "relative flex items-center gap-5 overflow-x-auto py-px shadow-[inset_0_-1px_0_var(--tabs-edge,var(--color-edge))] [scrollbar-width:none]",
  indicator: [
    "absolute bottom-0 left-0 h-0.5 bg-ink",
    "w-(--active-tab-width) translate-x-(--active-tab-left)",
    "transition-[translate,width] duration-200 ease-out-expo",
  ].join(" "),
  item: cn(
    interactiveVariants({ interactive: false }),
    "relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap font-medium text-control text-ink-secondary",
    "hover:text-ink data-active:text-ink",
  ),
}

function TabsIndicator({ className, ...props }: TabsPrimitive.Indicator.Props) {
  const { variant, size } = use(TabsVariantContext)

  return (
    <TabsPrimitive.Indicator
      className={mergeClassName(
        className,
        variant === "underline"
          ? UNDERLINE_CLASSES.indicator
          : [
              segmentedVariants({ variant, size }).indicator(),
              "h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left) translate-y-(--active-tab-top)",
            ],
      )}
      {...props}
    />
  )
}

type TabsListProps = TabsPrimitive.List.Props &
  Omit<VariantProps<typeof segmentedVariants>, "variant"> & {
    /** Defaults to `segmented`. Use `underline` for views above a table. */
    variant?: TabsVariant
  }

/** Groups the tab triggers and scrolls the active tab into view. */
function TabsList({
  className,
  children,
  variant = "segmented",
  size = "md",
  ...props
}: TabsListProps) {
  const listRef = useRef<HTMLDivElement>(null)

  useChoiceScroll(listRef)

  return (
    <TabsVariantContext value={{ variant, size }}>
      <TabsPrimitive.List
        ref={listRef}
        className={mergeClassName(
          className,
          variant === "underline"
            ? UNDERLINE_CLASSES.root
            : segmentedVariants({ variant, size }).root(),
        )}
        {...props}
      >
        <TabsIndicator />
        {children}
      </TabsPrimitive.List>
    </TabsVariantContext>
  )
}

/** Opens the panel with the same `value`. */
const TabsTrigger = memo(function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  const { variant, size } = use(TabsVariantContext)

  return (
    <TabsPrimitive.Tab
      className={mergeClassName(
        className,
        variant === "underline"
          ? UNDERLINE_CLASSES.item
          : [segmentedVariants({ variant, size }).item(), "data-active:text-ink"],
        "not-disabled:cursor-pointer disabled:opacity-50",
      )}
      {...props}
    />
  )
})

const tabsCountVariants = variants({
  base: "inline-flex h-4.5 items-center rounded-full px-1.5 font-medium text-2xs tabular-nums",

  variants: {
    tone: {
      muted: "bg-fill text-ink-muted",
      warning: "bg-warning-subtle text-warning-ink",
      danger: "bg-danger-subtle text-danger-ink",
    },
  },

  defaultVariants: {
    tone: "muted",
  },
})

type TabsCountProps = ComponentProps<"span"> & VariantProps<typeof tabsCountVariants>

/**
 * Shows a formatted count after a tab label. Use `warning` or `danger` for counts that need
 * attention.
 */
function TabsCount({ tone, className, ...props }: TabsCountProps) {
  return <span className={tabsCountVariants({ tone, className })} {...props} />
}

export { Tabs, TabsCount, TabsList, TabsPanel, TabsTrigger }
