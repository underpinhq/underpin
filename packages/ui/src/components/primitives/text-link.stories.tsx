import preview from "../../../.storybook/preview"
import { TextLink } from "./text-link"

const meta = preview.meta({
  component: TextLink,
  args: { href: "#docs", children: "read the setup guide" },
  render: args => (
    <p className="max-w-sm text-copy text-ink-secondary">
      Paste the snippet into your site's head, or <TextLink {...args} /> for every framework.
    </p>
  ),
})

export const Default = meta.story()

/** Use `muted` to inherit the surrounding text colour. */
export const Muted = meta.story({ args: { tone: "muted" } })
