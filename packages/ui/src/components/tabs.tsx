"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { createContext, memo, use } from "react"
import { controlTextClasses } from "../lib/classes"
import { interactiveVariants } from "../lib/interactive"
import { cn, variants, type VariantProps } from "../lib/variants"

const Tabs = TabsPrimitive.Root

// The parts below merge `className` outside the variants call, unlike everywhere else: Base UI
// types it as a function of the part's own state too, which `variants` cannot take.

const tabsListVariants = variants({
  slots: {
    list: "relative inline-flex items-center text-muted-foreground",
    // Positioned from the list's top-left corner rather than centred on it, so a list that
    // wraps onto a second row moves the pill down to the active tab's row as well as across.
    indicator:
      "absolute top-0 left-0 z-0 h-[var(--active-tab-height)] w-[var(--active-tab-width)] translate-x-[var(--active-tab-left)] translate-y-[var(--active-tab-top)] rounded-md transition-[translate,width,height] duration-200 ease-out-expo",
    trigger: cn(
      interactiveVariants(),
      "relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-md font-medium disabled:pointer-events-none disabled:opacity-50 hover:text-foreground data-active:text-foreground",
      // A finger's 40px target, centred on the tab and spilling into the row above and below
      // rather than growing the tab: a `min-height` here would stretch the pill, and with it
      // the card header the tabs sit in. Check it on a real phone: a desktop browser's mobile
      // emulation does not match `pointer: coarse`.
      "pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:top-1/2 pointer-coarse:before:h-10 pointer-coarse:before:-translate-y-1/2",
    ),
  },

  variants: {
    variant: {
      // Segmented control, sized like an `md` Button so it sits flush beside one in a header:
      // the same 13px text, the same `--spacing-control` height, the same outer edge, and a
      // 6px outer radius over a 3px inset (so the inner pill radius is 3px). Each tab fills
      // the track's height, so the pill meets the inset on every side.
      segmented: {
        list: "justify-center rounded-md bg-card p-[3px] shadow-edge",
        indicator: "rounded-[3px] bg-muted",
        trigger: ["h-full rounded-[3px] px-2.5", controlTextClasses],
      },
      // Plain pills: no track, no gap and no padding around the row, so the first label sits
      // flush with whatever the list aligns to; the active tab sits on a soft pill. For
      // in-card view switchers.
      plain: {
        indicator: "bg-muted",
        trigger: "px-2.5 py-1.5 text-sm",
      },
    },
    // `sm` is a step down for a card header: a 28px track with 12px labels. `xs` fits a
    // control inside a 28px menu row: a 24px track.
    size: {
      md: {},
      sm: {
        indicator: "rounded-sm",
        trigger: "rounded-sm px-2 py-[3px] text-xs/tight",
      },
      xs: {
        indicator: "rounded-sm",
        trigger: "h-full rounded-sm px-1.5 text-xs/tight",
      },
    },
  },

  // The track heights and the small track's inset live here: `h-control` is a custom
  // spacing token the class merger can't pair with `h-7`, so setting both on the same slot
  // keeps both, and the inset belongs to the track, not to the size.
  compoundVariants: [
    { variant: "segmented", size: "md", class: { list: "h-control" } },
    { variant: "segmented", size: "sm", class: { list: "h-7 p-0.5" } },
    { variant: "segmented", size: "xs", class: { list: "h-6 p-0.5" } },
  ],

  defaultVariants: {
    variant: "segmented",
    size: "md",
  },
})

type TabsVariant = NonNullable<VariantProps<typeof tabsListVariants>["variant"]>
type TabsSize = NonNullable<VariantProps<typeof tabsListVariants>["size"]>

const TabsVariantContext = createContext<{ variant: TabsVariant; size: TabsSize }>({
  variant: "segmented",
  size: "md",
})

/**
 * Sliding highlight that tracks the active tab via Base UI's --active-tab-* CSS variables.
 * Rendered automatically by TabsList, so every tab group shares one pill. 200ms on the
 * `--ease-out-expo` curve: a pill still travelling when the new panel lands reads as lag.
 */
function TabsIndicator({ className, ...props }: TabsPrimitive.Indicator.Props) {
  const { variant, size } = use(TabsVariantContext)

  return (
    <TabsPrimitive.Indicator
      className={cn(tabsListVariants({ variant, size }).indicator(), className)}
      {...props}
    />
  )
}

type TabsListProps = TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>

function TabsList({
  className,
  children,
  variant = "segmented",
  size = "md",
  ...props
}: TabsListProps) {
  return (
    <TabsVariantContext value={{ variant, size }}>
      <TabsPrimitive.List
        className={cn(tabsListVariants({ variant, size }).list(), className)}
        {...props}
      >
        <TabsIndicator />
        {children}
      </TabsPrimitive.List>
    </TabsVariantContext>
  )
}

// Memoised: a tab row re-renders with its card, and its triggers rarely change with it.
const TabsTrigger = memo(function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  const { variant, size } = use(TabsVariantContext)

  return (
    <TabsPrimitive.Tab
      className={cn(tabsListVariants({ variant, size }).trigger(), className)}
      {...props}
    />
  )
})

export { Tabs, TabsList, TabsTrigger }
