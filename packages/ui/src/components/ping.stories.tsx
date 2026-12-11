import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { Ping } from "./ping"

const TONES = ["neutral", "brand", "success", "warning", "danger"] as const

const meta = preview.meta({
  component: Ping,
})

export const Default = meta.story()

export const Tones = meta.story({
  render: args => (
    <div className="flex items-center gap-3">
      {TONES.map(tone => (
        <Ping key={tone} {...args} tone={tone} />
      ))}
    </div>
  ),
})

export const Sizes = meta.story({
  render: args => (
    <div className="flex items-center gap-3">
      <Ping {...args} size="sm" />
      <Ping {...args} size="md" />
      <Ping {...args} size="lg" />
    </div>
  ),
})

/** A status that is live right now. */
export const Animated = meta.story({ args: { tone: "success", animate: true, size: "lg" } })

/** An outline in the surface colour, for a dot laid over another element. */
export const Outline = meta.story({
  args: { tone: "success", outline: true, size: "lg", className: "absolute -top-0.5 -right-0.5" },
  render: args => (
    <span className="relative flex size-8 items-center justify-center rounded-md bg-fill text-xs font-medium">
      AC
      <Ping {...args} />
    </span>
  ),
})

/** Named for a screen reader, when no text beside it states the status. */
export const Labelled = meta.story({
  args: { tone: "success", label: "Online" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Online" })).toBeInTheDocument()
  },
})
