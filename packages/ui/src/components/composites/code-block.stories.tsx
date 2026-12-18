import { withStoryWidth } from "../../../.storybook/decorators"
import { NORTHWIND } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { CodeBlock } from "./code-block"

const SNIPPET = `<script
  defer
  data-site="${NORTHWIND.domain}"
  src="/js/script.js?site=${NORTHWIND.domain}&outbound=true&hash=true&manual=false&tagged-events=true"
></script>`

const meta = preview.meta({
  component: CodeBlock,
  args: { children: SNIPPET },
  decorators: [withStoryWidth("w-96")],
})

/** Focus the block to scroll long lines with the keyboard. */
export const Default = meta.story({})

export const Wrapped = meta.story({ args: { wrap: true } })

export const Copyable = meta.story({ args: { copyValue: SNIPPET } })
