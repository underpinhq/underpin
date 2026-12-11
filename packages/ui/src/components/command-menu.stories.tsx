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

/** Sites found for the query, as a server search would return them. */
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

/**
 * Each story opens the menu with the page, through `open`, so it shows without a click. The
 * dialog renders in a portal: query it through `screen`.
 */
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
    // An open menu covers the docs page, so each story renders in its own frame there.
    docs: { story: { inline: false, iframeHeight: "520px" } },
  },
})

export const Default = meta.story({
  play: async () => {
    await expectOpen("dialog", "Search or jump to…")
  },
})

/** The query matches labels, details and keywords: "pref" finds the settings row. */
export const Filtered = meta.story({
  play: async ({ args, userEvent }) => {
    await expectOpen("dialog", "Search or jump to…")
    await enterText(userEvent, screen.getByRole("combobox", { name: "Search" }), "pref")
    await expect(args.onQueryChange).toHaveBeenLastCalledWith("pref")
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1))
    await expect(screen.getByRole("option", { name: "Go to settings" })).toBeInTheDocument()
  },
})

/** Rows found elsewhere for the query, after the matches. */
export const WithResults = meta.story({
  args: { query: "", results: RESULTS },
  play: async () => {
    await expectOpen("dialog", "Search or jump to…")
    const result = screen.getByRole("option", { name: /Northwind/ })
    await expect(result.offsetHeight).toBe(32)
    await expect(screen.getByRole("option", { name: /^Go to sites/ }).offsetHeight).toBe(32)
  },
})

/** Results on their way: a spinner leads the search line. */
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

/** The search behind the results failed, so the list never reads as "No results". */
export const ErrorState = meta.story({
  name: "Error",
  args: { query: "north", results: RESULTS, error: true },
  play: async () => {
    await expectOpen("dialog", "Search or jump to…")
    await expect(await screen.findByText("Search failed. Try again.")).toBeInTheDocument()
  },
})

/** Under `sm` the menu opens as a bottom sheet. */
export const Phone = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
