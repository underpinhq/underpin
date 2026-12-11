import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { KeyIcon } from "../lib/icons"
import { Button } from "./button"
import { Callout, CalloutText } from "./callout"

const meta = preview.meta({
  component: Callout,
  subcomponents: { CalloutText },
  args: { children: <CalloutText>Reports update every hour.</CalloutText> },
  // A callout fills its container, so each story gives it the width of a form column.
  decorators: [
    Story => (
      <div className="w-96 max-w-[calc(100vw-2rem)]">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("note")).toHaveTextContent("Reports update every hour.")
  },
})

export const Warning = meta.story({
  args: {
    tone: "warning",
    children: <CalloutText>You have used 90% of this month’s events.</CalloutText>,
  },
})

export const Success = meta.story({
  args: { tone: "success", children: <CalloutText>Your domain is verified.</CalloutText> },
})

export const Danger = meta.story({
  args: { tone: "danger", children: <CalloutText>This cannot be undone.</CalloutText> },
})

/** Any glyph in the tone icon's place. */
export const CustomIcon = meta.story({
  args: { prefix: <KeyIcon />, children: <CalloutText>Keys are shown only once.</CalloutText> },
})

/** One trailing action, centred on the callout's height. */
export const WithAction = meta.story({
  args: {
    tone: "warning",
    children: <CalloutText className="grow">Your trial ends in 3 days.</CalloutText>,
    suffix: (
      <Button size="xs" variant="secondary">
        Upgrade
      </Button>
    ),
  },
})

/** A callout shown in answer to an action announces itself: `assertive` for a failure. */
export const LiveAssertive = meta.story({
  args: {
    tone: "danger",
    live: "assertive",
    children: <CalloutText>Couldn’t save your changes. Try again.</CalloutText>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Couldn’t save your changes.")
  },
})

/** `polite` for a confirmation: announced once the reader’s current speech ends. */
export const LivePolite = meta.story({
  args: {
    tone: "success",
    live: "polite",
    children: <CalloutText>Your changes are saved.</CalloutText>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Your changes are saved.")
  },
})
