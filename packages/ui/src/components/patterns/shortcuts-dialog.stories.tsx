import { expect, fn, screen, waitFor } from "storybook/test"
import { expectOpen, enterText } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { type Shortcut, useShortcuts } from "../../lib/shortcuts"
import { ShortcutsDialog } from "./shortcuts-dialog"

const SHORTCUTS: Shortcut[] = [
  { keys: "mod+k", label: "Search or jump to", group: "General", handler: fn() },
  { keys: "shift+?", label: "Show keyboard shortcuts", group: "General", handler: fn() },
  { keys: "g m", label: "Open workspace member permissions", group: "Navigation", handler: fn() },
  { keys: "g s", label: "Go to sites", group: "Navigation", handler: fn() },
  { keys: "g r", label: "Go to reports", group: "Navigation", handler: fn() },
  { keys: "t", label: "Today", group: "Date range", handler: fn() },
  { keys: "w", label: "Last 7 days", group: "Date range", handler: fn() },
  { keys: "m", label: "Last 30 days", group: "Date range", handler: fn() },
  { keys: "left", label: "Previous period", group: "Date range", handler: fn() },
  { keys: "right", label: "Next period", group: "Date range", handler: fn() },
]

function RegisteredShortcuts() {
  useShortcuts(SHORTCUTS)
  return null
}

// Register shortcuts alongside the dialog because it lists only mounted shortcuts.
const meta = preview.meta({
  component: ShortcutsDialog,
  args: { open: true, onOpenChange: fn() },
  decorators: [
    Story => (
      <>
        <RegisteredShortcuts />
        <Story />
      </>
    ),
  ],
  parameters: {
    // Isolate open dialogs so they cannot cover other stories.
    docs: { story: { inline: false, iframeHeight: "560px" } },
  },
})

export const Default = meta.story({
  play: async () => {
    const dialog = await expectOpen("dialog", "Keyboard shortcuts")
    await expect(dialog).not.toHaveTextContent("Press ? anywhere")
    await expect(screen.getByText("Date range")).toBeInTheDocument()
    await expect(screen.getByText("Previous period")).toBeInTheDocument()
  },
})

/** Search matches labels, groups and keys. */
export const Searched = meta.story({
  play: async ({ userEvent }) => {
    await expectOpen("dialog", "Keyboard shortcuts")
    await enterText(userEvent, screen.getByLabelText("Search shortcuts"), "period")
    await waitFor(() => expect(screen.queryByText("Go to sites")).toBeNull())
    await expect(screen.getByText("Next period")).toBeInTheDocument()
  },
})

export const NoMatches = meta.story({
  play: async ({ userEvent }) => {
    await expectOpen("dialog", "Keyboard shortcuts")
    await enterText(userEvent, screen.getByLabelText("Search shortcuts"), "export")
    await expect(await screen.findByText("No shortcuts match")).toBeInTheDocument()
  },
})

/** Below `sm`, the dialog opens as a bottom sheet without the footer. */
export const Phone = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
