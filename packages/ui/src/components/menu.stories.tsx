import { type ComponentProps, useState } from "react"
import { expect, fn, screen } from "storybook/test"
import { NORTHWIND } from "../../.storybook/fixtures"
import { expectOpen } from "../../.storybook/play"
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
    await expectOpen("menu", "Site actions")
    const transfer = screen.getByRole("menuitem", { name: "Transfer…" })
    await expect(transfer).toHaveAttribute("aria-disabled", "true")
    await expect(transfer).toHaveAccessibleDescription("Only owners can transfer a site.")
  },
})

/**
 * Checkbox and radio rows, in groups under their labels. The key printed beside a row picks it,
 * as a click would, and a checkbox row leaves the menu open.
 */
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
              shortcut={<MenuShortcut>V</MenuShortcut>}
              onCheckedChange={visitors => setColumns({ ...columns, visitors })}
            >
              Visitors
            </MenuCheckboxItem>
            <MenuCheckboxItem
              checked={columns.bounce}
              shortcut={<MenuShortcut>B</MenuShortcut>}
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
    const menu = await expectOpen("menu", "View options")
    // Focused directly: a docs page's frame for the story does not have focus to give the menu.
    menu.focus()
    await userEvent.keyboard("b")
    await expect(screen.getByRole("menuitemcheckbox", { name: /Bounce rate/ })).toHaveAttribute(
      "aria-checked",
      "true",
    )
    await expect(menu).toBeVisible()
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
  play: async ({ userEvent }) => {
    await expectOpen("menu", "Date range")
    const week = screen.getByRole("menuitemradio", { name: "Week" })
    await userEvent.click(week)
    await expect(week).toHaveAttribute("aria-checked", "true")
  },
})

/** `ActionsMenu` keeps its own open state, so its stories click the trigger to open it. */
const actionsMenu = meta.type<{
  args: Pick<ComponentProps<typeof ActionsMenu>, "label" | "placement">
}>()

/** The "…" menu of a list row: a quiet ghost trigger. */
export const Actions = actionsMenu.story({
  args: { label: `Actions for ${NORTHWIND.domain}` },
  parameters: { controls: { include: ["label", "placement"] } },
  render: ({ label, placement }) => (
    <div className="flex gap-2">
      {placement === "page" && <Button>Share</Button>}
      <ActionsMenu label={label} placement={placement}>
        <MenuItem>Open dashboard</MenuItem>
        <MenuItem>Copy link</MenuItem>
        <MenuSeparator />
        <MenuItem danger>Delete site</MenuItem>
      </ActionsMenu>
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: args.label }))
    await expectOpen("menu", args.label)
  },
})

/** In a page header, after the page's primary action: a secondary button as tall as it. */
export const PageActions = Actions.extend({
  args: { label: "More actions", placement: "page" },
})
