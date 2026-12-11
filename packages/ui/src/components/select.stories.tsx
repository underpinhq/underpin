import { expect, fn, screen, waitFor } from "storybook/test"
import { withTooltips } from "../../.storybook/decorators"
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

/**
 * The list renders in a portal and opens from its trigger, so a story that shows it opens it in
 * `play` and queries it through `screen`.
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
    withTooltips,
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
      <SelectContent>
        <SelectItem value="free">Free</SelectItem>
        <SelectItem value="pro">Pro</SelectItem>
        <SelectItem value="team">Team</SelectItem>
      </SelectContent>
    </Select>
  ),
})

/** Waits for the list to finish its entry animation, which starts transparent. */
async function expectList() {
  const list = await screen.findByRole("listbox")
  await waitFor(() => expect(list).toBeVisible())
}

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const trigger = canvas.getByRole("combobox", { name: "Plan" })
    await expect(trigger).toHaveTextContent("Pro")
    await userEvent.click(trigger)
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
      <SelectContent>
        <SelectItem value="free">Free</SelectItem>
        <SelectItem value="pro">Pro</SelectItem>
        <SelectItem value="team">Team</SelectItem>
      </SelectContent>
    </Select>
  ),
})

/** Groups under labels, options led by a glyph, and one that cannot be chosen says why. */
export const Grouped = meta.story({
  args: {
    items: Object.fromEntries(SITES.map(site => [site.id, site.name])),
    defaultValue: "site_2",
  },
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
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Site" }))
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
          <SelectContent>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="pro">Pro</SelectItem>
            <SelectItem value="team">Team</SelectItem>
          </SelectContent>
        </Select>
      ))}
    </div>
  ),
})

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("combobox", { name: "Plan" })).toBeDisabled()
  },
})
