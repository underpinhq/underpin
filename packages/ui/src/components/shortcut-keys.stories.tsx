import preview from "../../.storybook/preview"
import { ShortcutKeys } from "./shortcut-keys"

const meta = preview.meta({
  component: ShortcutKeys,
  args: { keys: "mod+s" },
})

export const Default = meta.story()

/** The letters alone, at the end of a menu row. */
export const InMenuRow = meta.story({
  args: { variant: "plain" },
  render: args => (
    <div className="flex w-56 items-center justify-between rounded-md bg-fill-subtle px-2 py-1.5 text-sm text-ink">
      Save view
      <ShortcutKeys {...args} />
    </div>
  ),
})
