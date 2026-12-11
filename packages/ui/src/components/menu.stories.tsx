import { type ComponentProps, useState } from "react"
import { expect, fn, screen, waitFor } from "storybook/test"
import preview from "../../.storybook/preview"
import { DeleteIcon, PlusIcon, SettingsIcon } from "../lib/icons"
import { Button } from "./button"
import {
  ActionsMenu,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuGroupHeader,
  MenuGroupLabel,
  MenuItem,
  MenuNote,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSegmentedGroup,
  MenuSegmentedItem,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
} from "./menu"

/**
 * Each story opens its menu with the page, so it shows without a click. The popup renders in a
 * portal: query it through `screen`.
 */
const meta = preview.meta({
  component: Menu,
  subcomponents: {
    MenuTrigger,
    MenuContent,
    MenuItem,
    MenuCheckboxItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSegmentedGroup,
    MenuSegmentedItem,
    MenuGroup,
    MenuGroupHeader,
    MenuGroupLabel,
    MenuSeparator,
    MenuNote,
    MenuShortcut,
    ActionsMenu,
  },
  args: { defaultOpen: true, onOpenChange: fn() },
  parameters: {
    // An open menu covers the docs page, so each story renders in its own frame there.
    docs: { story: { inline: false, iframeHeight: "360px" } },
  },
})

/** Waits for the menu named `name` to finish its entry animation, which starts transparent. */
async function expectOpen(name: string) {
  const menu = await screen.findByRole("menu", { name })
  await waitFor(() => expect(menu).toBeVisible())
  return menu
}

function SiteMenu(args: ComponentProps<typeof Menu>) {
  return (
    <Menu {...args}>
      <MenuTrigger render={<Button variant="secondary" />}>Site</MenuTrigger>
      <MenuContent label="Site actions">
        <MenuItem>
          Rename
          <MenuShortcut>R</MenuShortcut>
        </MenuItem>
        <MenuItem>
          <SettingsIcon />
          Settings
        </MenuItem>
        <MenuItem disabledReason="Only owners can transfer a site.">Transfer…</MenuItem>
        <MenuSeparator />
        <MenuItem danger>
          <DeleteIcon />
          Delete site
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

/** A disabled row keeps its reason, and a danger row its tone. */
export const Default = meta.story({
  render: args => <SiteMenu {...args} />,
  play: async () => {
    await expectOpen("Site actions")
    await expect(screen.getByRole("menuitem", { name: "Transfer…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  },
})

/** The key printed beside a row picks it, as a click would. */
export const ShortcutKey = meta.story({
  render: args => <SiteMenu {...args} />,
  play: async ({ args, userEvent }) => {
    await expectOpen("Site actions")
    // The key printed beside a row picks that row, which closes the menu.
    await userEvent.keyboard("r")
    await expect(args.onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  },
})

/** Checkbox and radio rows, in groups under their labels. */
export const Choices = meta.story({
  render: function Render(args) {
    const [columns, setColumns] = useState({ visitors: true, bounce: false })
    const [sort, setSort] = useState("visitors")

    return (
      <Menu {...args}>
        <MenuTrigger render={<Button variant="secondary" />}>View</MenuTrigger>
        <MenuContent label="View options">
          <MenuGroup>
            <MenuGroupLabel>Columns</MenuGroupLabel>
            <MenuCheckboxItem
              checked={columns.visitors}
              onCheckedChange={visitors => setColumns({ ...columns, visitors })}
            >
              Visitors
            </MenuCheckboxItem>
            <MenuCheckboxItem
              checked={columns.bounce}
              onCheckedChange={bounce => setColumns({ ...columns, bounce })}
            >
              Bounce rate
            </MenuCheckboxItem>
          </MenuGroup>
          <MenuSeparator />
          <MenuGroup>
            <MenuGroupLabel>Sort by</MenuGroupLabel>
            <MenuRadioGroup value={sort} onValueChange={setSort}>
              <MenuRadioItem value="visitors">Visitors</MenuRadioItem>
              <MenuRadioItem value="name">Name</MenuRadioItem>
            </MenuRadioGroup>
          </MenuGroup>
          <MenuNote>Applies to this table only.</MenuNote>
        </MenuContent>
      </Menu>
    )
  },
  play: async ({ userEvent }) => {
    await expectOpen("View options")
    const bounce = screen.getByRole("menuitemcheckbox", { name: "Bounce rate" })
    await userEvent.click(bounce)
    await expect(bounce).toHaveAttribute("aria-checked", "true")
  },
})

/** A segmented row of short choices under range presets, and a header with its own action. */
export const Segmented = meta.story({
  render: function Render(args) {
    const [bucket, setBucket] = useState("day")

    return (
      <Menu {...args}>
        <MenuTrigger render={<Button variant="secondary" />}>Last 30 days</MenuTrigger>
        <MenuContent label="Date range">
          <MenuGroup>
            <MenuGroupHeader
              label="Saved ranges"
              action={
                <MenuItem aria-label="Save this range" className="size-7 justify-center p-0">
                  <PlusIcon />
                </MenuItem>
              }
            />
            <MenuItem>Last 7 days</MenuItem>
            <MenuItem>Last 30 days</MenuItem>
          </MenuGroup>
          <MenuSeparator />
          <MenuSegmentedGroup aria-label="Interval" value={bucket} onValueChange={setBucket}>
            <MenuSegmentedItem value="hour">Hour</MenuSegmentedItem>
            <MenuSegmentedItem value="day">Day</MenuSegmentedItem>
            <MenuSegmentedItem value="week">Week</MenuSegmentedItem>
          </MenuSegmentedGroup>
        </MenuContent>
      </Menu>
    )
  },
  play: async () => {
    await expectOpen("Date range")
    await expect(screen.getByRole("menuitemradio", { name: "Day" })).toHaveAttribute(
      "aria-checked",
      "true",
    )
  },
})

/** The "…" menu of a list row. Its trigger opens it, so this one story takes a click. */
export const Actions = meta.story({
  args: { defaultOpen: undefined },
  render: () => (
    <ActionsMenu label="Actions for northwind.io">
      <MenuItem>Open dashboard</MenuItem>
      <MenuItem>Copy link</MenuItem>
      <MenuSeparator />
      <MenuItem danger>Delete site</MenuItem>
    </ActionsMenu>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Actions for northwind.io" }))
    await expectOpen("Actions for northwind.io")
  },
})

/** The page header’s variant: a secondary button as tall as the actions beside it. */
export const PageActions = meta.story({
  args: { defaultOpen: undefined },
  render: () => (
    <div className="flex gap-2">
      <Button>Share</Button>
      <ActionsMenu label="More actions" placement="page">
        <MenuItem>Export CSV</MenuItem>
      </ActionsMenu>
    </div>
  ),
})
