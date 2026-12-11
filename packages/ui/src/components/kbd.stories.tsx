import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { Kbd } from "./kbd"

const meta = preview.meta({
  component: Kbd,
  args: { children: "K" },
})

export const Default = meta.story()

export const Variants = meta.story({
  render: args => (
    <div className="flex items-center gap-3">
      <Kbd {...args} variant="outline" />
      <Kbd {...args} variant="soft" />
      <Kbd {...args} variant="plain" />
    </div>
  ),
})

/**
 * A shortcut's key names, drawn per platform: `mod` is ⌘ on a Mac and Ctrl elsewhere. A screen
 * reader hears the keys spelled out.
 */
export const Keys = meta.story({
  args: { keys: "mod+shift+k" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/shift.*k/i)).toHaveClass("sr-only")
  },
})

/** The modifier props draw the Mac glyphs on every platform. */
export const Modifiers = meta.story({ args: { meta: true, shift: true, children: "P" } })

/** Beside a label in help text. */
export const InText = meta.story({
  render: args => (
    <p className="text-copy text-ink-secondary">
      Press <Kbd {...args} keys="/" /> to search, or <Kbd {...args} keys="mod+k" /> to open the
      command menu.
    </p>
  ),
})
