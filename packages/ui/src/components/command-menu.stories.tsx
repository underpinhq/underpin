import { expect, fn, screen, waitFor } from "storybook/test"
import { SITES } from "../../.storybook/fixtures"
import { expectOpen, enterText } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import type { CommandMenuOptionGroup } from "../lib/command-menu"
import { PlusIcon, SettingsIcon } from "../lib/icons"
import { Avatar } from "./avatar"
import { Badge } from "./badge"
import {
  CommandMenu,
  CommandMenuCollection,
  CommandMenuDialog,
  CommandMenuEmpty,
  CommandMenuFooter,
  CommandMenuGroup,
  CommandMenuGroupLabel,
  CommandMenuHint,
  CommandMenuInput,
  CommandMenuItem,
  CommandMenuList,
  CommandMenuShortcut,
} from "./command-menu"

const GROUPS: CommandMenuOptionGroup[] = [
  {
    id: "navigate",
    label: "Navigate",
    items: [
      { id: "sites", label: "Go to sites", href: "#sites", shortcut: "mod+1" },
      { id: "reports", label: "Go to reports", href: "#reports", shortcut: "mod+2" },
      {
        id: "settings",
        label: "Go to settings",
        href: "#settings",
        icon: <SettingsIcon />,
        keywords: ["preferences"],
      },
    ],
  },
  {
    id: "actions",
    label: "Actions",
    items: [
      { id: "new-site", label: "Add a site", icon: <PlusIcon />, onSelect: fn() },
      {
        id: "transfer",
        label: "Transfer a site",
        disabled: true,
        hint: "Owners only",
      },
    ],
  },
]

const RESULTS: CommandMenuOptionGroup[] = [
  {
    id: "sites",
    label: "Sites",
    items: SITES.slice(0, 3).map(site => ({
      id: site.id,
      label: site.name,
      detail: site.domain,
      href: `#${site.id}`,
      icon: <Avatar name={site.name} shape="square" size="xs" />,
      hint: <Badge size="sm">{site.plan}</Badge>,
    })),
  },
]

const meta = preview.meta({
  component: CommandMenu,
  subcomponents: {
    CommandMenuDialog,
    CommandMenuInput,
    CommandMenuList,
    CommandMenuGroup,
    CommandMenuGroupLabel,
    CommandMenuCollection,
    CommandMenuItem,
    CommandMenuHint,
    CommandMenuShortcut,
    CommandMenuEmpty,
    CommandMenuFooter,
  },
  args: { open: true, onOpenChange: fn(), groups: GROUPS, onQueryChange: fn() },
  parameters: {
    // Isolate the open menu so it cannot cover other stories.
    docs: { story: { inline: false, iframeHeight: "520px" } },
  },
})

export const Default = meta.story({
  play: async () => {
    await expectOpen("dialog", "Search or jump to…")
  },
})

/** Search includes keywords, so “pref” finds settings. */
export const Filtered = meta.story({
  play: async ({ args, userEvent }) => {
    await expectOpen("dialog", "Search or jump to…")
    await enterText(userEvent, screen.getByRole("combobox", { name: "Search" }), "pref")
    await expect(args.onQueryChange).toHaveBeenLastCalledWith("pref")
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1))
    await expect(screen.getByRole("option", { name: "Go to settings" })).toBeInTheDocument()
  },
})

/** Server results follow local matches. */
export const WithResults = meta.story({
  args: { query: "", results: RESULTS },
  play: async () => {
    await expectOpen("dialog", "Search or jump to…")
    const result = screen.getByRole("option", { name: /Northwind/ })
    await expect(result.offsetHeight).toBe(32)
    await expect(screen.getByRole("option", { name: /^Go to sites/ }).offsetHeight).toBe(32)
  },
})

export const Loading = meta.story({
  args: { query: "north", loading: true },
  play: async () => {
    await expectOpen("dialog", "Search or jump to…")
    await expect(await screen.findByText("Searching…")).toBeInTheDocument()
  },
})

export const Empty = meta.story({
  args: { query: "invoices" },
  play: async () => {
    await expectOpen("dialog", "Search or jump to…")
    await expect(await screen.findByText("No results for “invoices”")).toBeInTheDocument()
  },
})

/** A failed search takes precedence over the empty state. */
export const ErrorState = meta.story({
  name: "Error",
  args: { query: "north", results: RESULTS, error: true },
  play: async () => {
    await expectOpen("dialog", "Search or jump to…")
    await expect(await screen.findByText("Search failed. Try again.")).toBeInTheDocument()
  },
})

/** Below `sm`, the menu opens as a bottom sheet. */
export const Phone = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
