"use client"

import { type ComponentProps, createContext, type ReactNode, use, useId } from "react"
import { cn } from "../../lib/variants"
import { Tabs, TabsList, TabsTrigger } from "../primitives/tabs"

/** Connects the tab row to the card body outside the `Tabs` root. */
export const BreakdownPanelContext = createContext<string | undefined>(undefined)

function toActiveTabId(panelId: string) {
  return `${panelId}-tab`
}

/** Pass `id` to `BreakdownPanelContext` and spread `props` on the card body. */
export function useBreakdownPanel() {
  const id = useId()

  return { id, props: { id, role: "tabpanel", "aria-labelledby": toActiveTabId(id) } as const }
}

/** Links a custom tab to the panel. Only the selected tab names it. */
export function useBreakdownTabProps(selected: boolean) {
  const panelId = use(BreakdownPanelContext)

  return {
    id: panelId && selected ? toActiveTabId(panelId) : undefined,
    "aria-controls": panelId,
  }
}

interface BreakdownCardTabProps extends ComponentProps<typeof TabsTrigger> {
  selected: boolean
}

/** Connects a tab to the panel it controls. */
export function BreakdownCardTab({ selected, ...props }: BreakdownCardTabProps) {
  return <TabsTrigger {...useBreakdownTabProps(selected)} {...props} />
}

interface BreakdownCardTabsProps<T extends string> {
  /** Name the tab list for screen readers, usually with the card title. */
  "aria-label"?: string
  options: readonly { value: T; label: string }[]
  /** Accepts an option value or a custom tab’s value. */
  value: T | (string & {})
  onChange: (value: T) => void
  /** Custom tabs after the options, such as a menu trigger. */
  children?: ReactNode
  /** Scrolls the tabs horizontally on phones. By default they wrap. */
  scroll?: boolean
}

/** Pass as `actions` to switch views in a `BreakdownCard`. */
export function BreakdownCardTabs<T extends string>({
  options,
  value,
  onChange,
  children,
  scroll,
  "aria-label": label,
}: BreakdownCardTabsProps<T>) {
  return (
    <Tabs
      value={value}
      // Custom tabs handle their own clicks.
      onValueChange={next => {
        const option = options.find(item => item.value === next)
        if (option) onChange(option.value)
      }}
      className={cn(scroll && "min-w-0")}
    >
      <TabsList
        aria-label={label}
        variant="plain"
        size="sm"
        className={cn(
          "-me-2 flex-wrap justify-end",
          // Allow 1px for the focus outline inside the scroll area. On a touch screen a tab's
          // 40px hit area overhangs it by 6px, so the row pads by that much more: the scroll area
          // would clip the overhang, and taps on it would be lost.
          scroll &&
            "max-sm:-my-px max-sm:-ms-px max-sm:-me-[calc(--spacing(2)+1px)] max-sm:max-w-[calc(100%+--spacing(2)+2px)] max-sm:flex-nowrap max-sm:justify-start max-sm:overflow-x-auto max-sm:overflow-y-hidden max-sm:p-px max-sm:[scrollbar-width:none] max-sm:pointer-coarse:-my-[calc(--spacing(1.5)+1px)] max-sm:pointer-coarse:py-[calc(--spacing(1.5)+1px)]",
        )}
      >
        {options.map(option => (
          <BreakdownCardTab
            key={option.value}
            value={option.value}
            selected={option.value === value}
          >
            {option.label}
          </BreakdownCardTab>
        ))}
        {children}
      </TabsList>
    </Tabs>
  )
}
