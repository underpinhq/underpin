import preview from "../../../.storybook/preview"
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

/** `mod` displays Command on macOS and Ctrl elsewhere. Screen readers hear the full key names. */
export const Keys = meta.story({ args: { keys: "mod+shift+k" } })

/** Explicit modifier props use Mac symbols on every platform. */
export const Modifiers = meta.story({ args: { meta: true, shift: true, children: "P" } })

export const InText = meta.story({
  render: args => (
    <p className="text-copy text-ink-secondary">
      Press <Kbd {...args} keys="/" /> to search, or <Kbd {...args} keys="mod+k" /> to open the
      command menu.
    </p>
  ),
})
