import { NORTHWIND } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { CodeBlock } from "./code-block"

const SNIPPET = `<script
  defer
  data-site="${NORTHWIND.domain}"
  src="/js/script.js?site=${NORTHWIND.domain}&outbound=true&hash=true&manual=false&tagged-events=true"
></script>`

const meta = preview.meta({
  component: CodeBlock,
  args: { children: SNIPPET },
  // A block fills its container, so each story gives it the width of a dialog's body.
  decorators: [
    Story => (
      <div className="w-96 max-w-[calc(100vw-2rem)]">
        <Story />
      </div>
    ),
  ],
})

/** A long line scrolls sideways, and the block takes focus so a keyboard can scroll it. */
export const Default = meta.story({})

/** Long lines wrap instead, for a snippet read and copied whole. */
export const Wrapped = meta.story({ args: { wrap: true } })
