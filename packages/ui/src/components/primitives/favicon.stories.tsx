import { expect } from "storybook/test"
import { BROKEN_IMAGE, drawImage } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { InfoIcon } from "../../lib/icons"
import { Favicon } from "./favicon"

const SIZES = ["xs", "sm", "lg", "2xl"] as const

const ICON = drawImage("A", "darkorange")

const meta = preview.meta({
  component: Favicon,
  args: { src: ICON, name: "acme.test", label: "acme.test" },
})

export const Default = meta.story()

function renderSizes(args: Parameters<typeof Favicon>[0]) {
  return (
    <div className="flex items-center gap-3">
      {SIZES.map(size => (
        <Favicon key={size} {...args} size={size} />
      ))}
    </div>
  )
}

export const Sizes = meta.story({ render: renderSizes })

/** The fallback skips a leading `www.` when choosing the initial. */
export const Letter = meta.story({
  args: { src: undefined, name: "www.globex.test" },
  render: renderSizes,
})

export const Failed = meta.story({
  args: { src: BROKEN_IMAGE, size: "lg" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("A")).toBeInTheDocument()
  },
})

export const CustomFallback = meta.story({
  args: { src: BROKEN_IMAGE, size: "lg", fallback: <InfoIcon className="size-4 text-ink-muted" /> },
})
