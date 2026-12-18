import { useId, useState } from "react"
import { expect, fn, mocked, screen, waitFor } from "storybook/test"
import { drawSiteIcon, SITES } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { Favicon } from "./favicon"
import { Label } from "./label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./select"

const PLANS = { free: "Free", pro: "Pro", team: "Team" }

const PLAN_ITEMS = Object.entries(PLANS).map(([value, label]) => (
  <SelectItem key={value} value={value}>
    {label}
  </SelectItem>
))

const meta = preview.meta({
  component: Select<string>,
  subcomponents: {
    SelectTrigger,
    SelectValue,
    SelectContent,
    SelectItem,
    SelectGroup,
    SelectLabel,
    SelectSeparator,
  },
  args: { items: PLANS, defaultValue: "pro", onValueChange: fn() },
  decorators: [
    Story => (
      <div className="w-56">
        <Story />
      </div>
    ),
  ],
  render: args => (
    <Select {...args}>
      <SelectTrigger aria-label="Plan">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{PLAN_ITEMS}</SelectContent>
    </Select>
  ),
})

// The list starts transparent, so wait for the entrance animation.
async function expectList() {
  const list = await screen.findByRole("listbox")
  await waitFor(() => expect(list).toBeVisible())
}

// Isolate open lists so they cannot cover other stories.
const OPEN_LIST_PARAMETERS = { docs: { story: { inline: false, iframeHeight: "280px" } } }

export const Default = meta.story()

export const Open = meta.story({
  args: { defaultOpen: true },
  parameters: OPEN_LIST_PARAMETERS,
  play: async ({ args, canvas, userEvent }) => {
    const trigger = canvas.getByRole("combobox", { name: "Plan" })
    await expectList()
    await userEvent.click(screen.getByRole("option", { name: "Team" }))
    await expect(args.onValueChange).toHaveBeenCalledWith("team", expect.anything())
    await expect(trigger).toHaveTextContent("Team")
  },
})

/**
 * Give the label an ID so the open list shares the trigger’s accessible name.
 * Use `SelectField` to bind a single choice to a form field.
 */
export const FlatList = meta.type<{ args: { onBlur: () => void } }>().story({
  args: { defaultValue: undefined, onBlur: fn() },
  parameters: {
    docs: {
      source: {
        code: `import { useId, useState } from "react"
import { Label } from "@underpin/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@underpin/ui/select"

const plans = { free: "Free", pro: "Pro", team: "Team" }

export function PlanPicker({ onBlur }: { onBlur: () => void }) {
  const triggerId = useId()
  const labelId = useId()
  const [plan, setPlan] = useState<string | null>("pro")

  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId} htmlFor={triggerId}>Plan</Label>
      <Select items={plans} value={plan} onValueChange={setPlan}>
        <SelectTrigger id={triggerId} onBlur={onBlur}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(plans).map(([value, label]) => (
            <SelectItem key={value} value={value}>{label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}`,
      },
    },
  },
  render: function Render({ onBlur, onValueChange, ...args }) {
    const triggerId = useId()
    const labelId = useId()
    const [plan, setPlan] = useState<string | null>("pro")

    return (
      <div className="flex flex-col gap-2">
        <Label id={labelId} htmlFor={triggerId}>
          Plan
        </Label>
        <Select
          {...args}
          value={plan}
          onValueChange={(value, details) => {
            setPlan(value)
            onValueChange?.(value, details)
          }}
        >
          <SelectTrigger id={triggerId} onBlur={onBlur}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>{PLAN_ITEMS}</SelectContent>
        </Select>
      </div>
    )
  },
  play: async ({ args, canvas, userEvent }) => {
    const trigger = canvas.getByRole("combobox", { name: "Plan" })
    await userEvent.click(trigger)
    await expectList()
    await expect(screen.getByRole("listbox")).toHaveAccessibleName("Plan")
    await userEvent.click(screen.getByRole("option", { name: "Free" }))
    await expect(args.onValueChange).toHaveBeenCalledWith("free", expect.anything())
    await expect(trigger).toHaveTextContent("Free")
    await waitFor(() => expect(trigger).toHaveFocus())
    mocked(args.onBlur).mockClear()
    await userEvent.tab()
    await expect(args.onBlur).toHaveBeenCalledOnce()
  },
})

export const Placeholder = meta.story({
  args: { defaultValue: null },
  render: args => (
    <Select {...args}>
      <SelectTrigger aria-label="Plan">
        <SelectValue placeholder="Choose a plan" />
      </SelectTrigger>
      <SelectContent>{PLAN_ITEMS}</SelectContent>
    </Select>
  ),
})

export const Grouped = meta.story({
  args: {
    items: Object.fromEntries(SITES.map(site => [site.id, site.name])),
    defaultValue: "site_2",
    defaultOpen: true,
  },
  parameters: OPEN_LIST_PARAMETERS,
  render: args => (
    <Select {...args}>
      <SelectTrigger aria-label="Site">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Active</SelectLabel>
          {SITES.filter(site => !site.archived).map(site => (
            <SelectItem
              key={site.id}
              value={site.id}
              prefix={<Favicon src={drawSiteIcon(site)} name={site.domain} />}
            >
              {site.name}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>Archived</SelectLabel>
          {SITES.filter(site => site.archived).map(site => (
            <SelectItem
              key={site.id}
              value={site.id}
              prefix={<Favicon src={drawSiteIcon(site)} name={site.domain} />}
              disabledReason="Restore the site to see its reports."
            >
              {site.name}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  ),
  play: async () => {
    await expectList()
    await expect(screen.getByRole("option", { name: "Vandelay" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  },
})

export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-2">
      {(["sm", "md", "lg"] as const).map(size => (
        <Select key={size} {...args}>
          <SelectTrigger size={size} aria-label={`Plan, ${size}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>{PLAN_ITEMS}</SelectContent>
        </Select>
      ))}
    </div>
  ),
})

export const Invalid = meta.story({
  render: args => (
    <Select {...args}>
      <SelectTrigger aria-label="Plan" aria-invalid>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{PLAN_ITEMS}</SelectContent>
    </Select>
  ),
})

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("combobox", { name: "Plan" })).toBeDisabled()
  },
})
