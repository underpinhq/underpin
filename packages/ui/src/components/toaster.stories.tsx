import { toast } from "sonner"
import { expect, screen, waitFor } from "storybook/test"
import preview from "../../.storybook/preview"
import { Toaster } from "./toaster"

/**
 * Each story raises its toasts as it loads, so they show without a click. A story’s toasts stay
 * until it ends: one that leaves on its own would be gone before anyone reads it.
 */
const meta = preview.meta({
  component: Toaster,
  parameters: {
    layout: "fullscreen",
    // The toasts sit in the viewport’s corner, so each story renders in its own frame there.
    docs: { story: { inline: false, iframeHeight: "280px" } },
  },
  // The page under the toasts, so the corner they sit in has a height.
  decorators: [
    Story => (
      <div className="h-dvh">
        <Story />
      </div>
    ),
  ],
  beforeEach() {
    return () => toast.dismiss()
  },
})

const STAY = { duration: Number.POSITIVE_INFINITY }

/** Waits for the toast saying `title` to finish sliding in, which starts transparent. */
async function expectToast(title: string) {
  const toastTitle = await screen.findByText(title)
  await waitFor(() => expect(toastTitle).toBeVisible())
}

export const Default = meta.story({
  play: async () => {
    toast("Report scheduled", { ...STAY, description: "It goes out every Monday at 9:00." })
    await expectToast("Report scheduled")
  },
})

export const Success = meta.story({
  play: async () => {
    toast.success("Changes saved", STAY)
    await expectToast("Changes saved")
  },
})

export const ErrorState = meta.story({
  name: "Error",
  play: async () => {
    toast.error("Couldn’t save your changes", {
      ...STAY,
      description: "The server did not answer. Try again in a minute.",
    })
    await expectToast("Couldn’t save your changes")
  },
})

export const Info = meta.story({
  play: async () => {
    toast.info("A new version is available", STAY)
    await expectToast("A new version is available")
  },
})

export const Loading = meta.story({
  play: async () => {
    toast.loading("Exporting 12 reports…", STAY)
    await expectToast("Exporting 12 reports…")
  },
})

/** Several at once collapse into a stack behind the newest. */
export const Stacked = meta.story({
  play: async () => {
    toast.success("Northwind added", STAY)
    toast.success("Globex added", STAY)
    toast.error("Initech could not be added", STAY)
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(3))
  },
})

/** The close button dismisses a toast. */
export const Dismissed = meta.story({
  play: async ({ userEvent }) => {
    toast("Link copied", STAY)
    await screen.findByText("Link copied")
    await userEvent.click(screen.getByRole("button", { name: /close/i }))
    await waitFor(() => expect(screen.queryByText("Link copied")).toBeNull())
  },
})

export const LongTitle = meta.story({
  play: async () => {
    const title = "Your changes have been saved and the report is ready to share."
    toast.success(title, { ...STAY, description: "Anyone with the link can view it." })
    await expectToast(title)
  },
})
