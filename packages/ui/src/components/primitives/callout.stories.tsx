import { expect } from "storybook/test"
import { withStoryWidth } from "../../../.storybook/decorators"
import preview from "../../../.storybook/preview"
import { KeyIcon } from "../../lib/icons"
import { Button } from "./button"
import { Callout, CalloutText } from "./callout"

const meta = preview.meta({
  component: Callout,
  subcomponents: { CalloutText },
  args: { message: "Reports update every hour." },
  decorators: [withStoryWidth("w-96")],
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("note")).toHaveTextContent("Reports update every hour.")
  },
})

export const Warning = meta.story({
  args: {
    tone: "warning",
    message: "You have used 90% of this month’s events.",
  },
})

export const Success = meta.story({
  args: { tone: "success", message: "Your domain is verified." },
})

export const Danger = meta.story({
  args: { tone: "danger", message: "This cannot be undone." },
})

export const CustomIcon = meta.story({
  args: { prefix: <KeyIcon />, message: "Keys are shown only once." },
})

export const WithAction = meta.story({
  args: {
    tone: "warning",
    message: undefined,
    children: <CalloutText className="grow">Your trial ends in 3 days.</CalloutText>,
    suffix: (
      <Button size="xs" variant="secondary">
        Upgrade
      </Button>
    ),
  },
})

/** Use `assertive` for urgent failures that should interrupt speech. */
export const LiveAssertive = meta.story({
  args: {
    tone: "danger",
    live: "assertive",
    message: "Couldn’t save your changes. Try again.",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Couldn’t save your changes.")
  },
})

/** Use `polite` for confirmations that can wait for a pause in speech. */
export const LivePolite = meta.story({
  args: {
    tone: "success",
    live: "polite",
    message: "Your changes are saved.",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Your changes are saved.")
  },
})
