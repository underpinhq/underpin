import { useState } from "react"
import { expect, fn, screen, waitFor } from "storybook/test"
import { SITES } from "../../../.storybook/fixtures"
import { expectOpen, enterText } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { PlusIcon, SettingsIcon } from "../../lib/icons"
import { Avatar } from "../primitives/avatar"
import { Badge } from "../primitives/badge"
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
  type CommandMenuOption,
  type CommandMenuOptionGroup,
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

/** Pass `groups` to `CommandMenu` for built-in filtering. Give each option an `href` or `onSelect`. */
export const Default = meta.story({
  parameters: {
    docs: {
      source: {
        code: `import { useState } from "react"
import { CommandMenu } from "@underpin/ui/command-menu"

export function SiteCommands({ addSite }: { addSite: () => void }) {
  const [open, setOpen] = useState(false)

  return (
    <CommandMenu
      open={open}
      onOpenChange={setOpen}
      groups={[
        { id: "navigate", label: "Navigate", items: [
          { id: "sites", label: "Go to sites", href: "#sites" },
        ] },
        { id: "actions", label: "Actions", items: [
          { id: "new-site", label: "Add a site", onSelect: addSite },
        ] },
      ]}
    />
  )
}`,
      },
    },
  },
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

/** Use `CommandMenuDialog` to filter by domain and render each site with its plan. */
export const AdvancedComposition = meta.story({
  args: { groups: RESULTS },
  render: function Render({ open, onOpenChange, groups, onQueryChange }) {
    const [query, setQuery] = useState("")
    const domain = query.trim().toLowerCase()
    const matches = groups.flatMap(group => {
      const items = group.items.filter(item => item.detail?.includes(domain))
      return items.length ? [{ ...group, items }] : []
    })

    return (
      <CommandMenuDialog
        open={open}
        onOpenChange={onOpenChange}
        label="Search by domain"
        items={matches}
        query={query}
        onQueryChange={next => {
          setQuery(next)
          onQueryChange?.(next)
        }}
      >
        <CommandMenuInput aria-label="Domain" placeholder="Search by domain" />
        <CommandMenuList>
          {(group: CommandMenuOptionGroup) => (
            <CommandMenuGroup key={group.id} items={group.items}>
              <CommandMenuGroupLabel>{group.label}</CommandMenuGroupLabel>
              <CommandMenuCollection>
                {(item: CommandMenuOption) => (
                  <CommandMenuItem
                    key={item.id}
                    value={item}
                    href={item.href}
                    prefix={item.icon}
                    suffix={item.hint}
                    detail={item.label}
                  >
                    {item.detail}
                  </CommandMenuItem>
                )}
              </CommandMenuCollection>
            </CommandMenuGroup>
          )}
        </CommandMenuList>
        <CommandMenuEmpty>No matching sites.</CommandMenuEmpty>
        <CommandMenuFooter />
      </CommandMenuDialog>
    )
  },
  play: async ({ args, userEvent }) => {
    await expectOpen("dialog", "Search by domain")
    await enterText(userEvent, screen.getByRole("combobox", { name: "Domain" }), ".io")
    await expect(args.onQueryChange).toHaveBeenLastCalledWith(".io")
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1))
    await expect(screen.getByRole("option", { name: /northwind\.io/ })).toHaveTextContent("Pro")
  },
})
