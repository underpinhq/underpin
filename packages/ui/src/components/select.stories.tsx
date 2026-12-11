import { expect, fn, screen, waitFor } from "storybook/test"
import { drawSiteIcon, SITES } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { Favicon } from "./favicon"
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

/**
 * A story that shows the list opens it with the page, through `defaultOpen`, in a docs frame of
 * its own. The list renders in a portal: query it through `screen`.
 */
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
    // A field fills its container, so each story gives it the width of a form column.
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

/** Waits for the list to finish its entry animation, which starts transparent. */
async function expectList() {
  const list = await screen.findByRole("listbox")
  await waitFor(() => expect(list).toBeVisible())
}

/** An open list covers the docs page, so a story that opens one renders in its own frame. */
const OPEN_LIST_PARAMETERS = { docs: { story: { inline: false, iframeHeight: "280px" } } }

export const Default = meta.story()

/** The list open, with the current plan checked. Picking a plan closes it and shows the pick. */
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

/** Groups under labels, options led by a glyph, and one that cannot be chosen says why. */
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
