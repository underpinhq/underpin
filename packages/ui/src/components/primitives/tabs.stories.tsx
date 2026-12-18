import type { ComponentProps } from "react"
import { expect, fn } from "storybook/test"
import { withStoryWidth } from "../../../.storybook/decorators"
import preview from "../../../.storybook/preview"
import { Tabs, TabsCount, TabsList, TabsPanel, TabsTrigger } from "./tabs"

type ListOptions = Pick<ComponentProps<typeof TabsList>, "variant" | "size">

const meta = preview.type<{ args: ListOptions }>().meta({
  component: Tabs,
  subcomponents: { TabsList, TabsTrigger, TabsCount, TabsPanel },
  args: { defaultValue: "active", onValueChange: fn() },
  decorators: [withStoryWidth("w-80")],
  render: ({ variant, size, ...args }) => (
    <Tabs {...args}>
      <TabsList aria-label="Site views" variant={variant} size={size}>
        <TabsTrigger value="active">Active</TabsTrigger>
        <TabsTrigger value="archived">Archived</TabsTrigger>
      </TabsList>
      <TabsPanel className="mt-4 text-sm" value="active">
        Northwind
      </TabsPanel>
      <TabsPanel className="mt-4 text-sm" value="archived">
        Vandelay
      </TabsPanel>
    </Tabs>
  ),
})

const PANEL_EXAMPLE = `import { Tabs, TabsList, TabsPanel, TabsTrigger } from "@underpin/ui/tabs"

export function SiteViews() {
  return (
    <Tabs defaultValue="active">
      <TabsList aria-label="Site views">
        <TabsTrigger value="active">Active</TabsTrigger>
        <TabsTrigger value="archived">Archived</TabsTrigger>
      </TabsList>
      <TabsPanel className="mt-4 text-sm" value="active">Northwind</TabsPanel>
      <TabsPanel className="mt-4 text-sm" value="archived">Vandelay</TabsPanel>
    </Tabs>
  )
}`

export const Default = meta.story({
  parameters: { docs: { source: { code: PANEL_EXAMPLE } } },
})

/** Arrow keys move focus. Press Enter or Space to open the focused tab’s panel. */
export const Keyboard = Default.extend({
  play: async ({ args, canvas, userEvent }) => {
    const archived = canvas.getByRole("tab", { name: "Archived" })
    await userEvent.tab()
    await userEvent.keyboard("{ArrowRight}")
    await expect(archived).toHaveFocus()
    await expect(canvas.getByRole("tabpanel", { name: "Active" })).toHaveTextContent("Northwind")
    await userEvent.keyboard("{Enter}")
    await expect(args.onValueChange).toHaveBeenCalledWith("archived", expect.anything())
    await expect(archived).toHaveAttribute("aria-selected", "true")
    const panel = canvas.getByRole("tabpanel", { name: "Archived" })
    await expect(panel).toHaveTextContent("Vandelay")
    await expect(archived).toHaveAttribute("aria-controls", panel.id)
  },
})

export const Plain = meta.story({ args: { variant: "plain", size: "sm" } })

export const Underline = meta.story({ args: { variant: "underline" } })
