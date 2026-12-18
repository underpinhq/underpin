import { toast } from "sonner"
import { expect, screen, waitFor } from "storybook/test"
import preview from "../../../.storybook/preview"
import { Toaster } from "./toaster"

// Keep toasts open for the life of each story so readers have time to inspect them.
const meta = preview.meta({
  component: Toaster,
  parameters: {
    layout: "fullscreen",
    // Isolate each story so its toasts stay within its viewport.
    docs: { story: { inline: false, iframeHeight: "280px" } },
  },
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

// Toasts start transparent, so wait for the slide animation before checking visibility.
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

export const Stacked = meta.story({
  play: async () => {
    toast.success("Northwind added", STAY)
    toast.success("Globex added", STAY)
    toast.error("Initech could not be added", STAY)
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(3))
  },
})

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
