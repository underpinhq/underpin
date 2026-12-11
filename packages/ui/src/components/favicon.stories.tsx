import { expect } from "storybook/test"
import { drawImage } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { InfoIcon } from "../lib/icons"
import { Favicon } from "./favicon"

const SIZES = ["xs", "sm", "lg", "2xl"] as const

const ICON = drawImage("A", "darkorange")
/** A `data:` URL the browser cannot decode, so the icon fails as a dead link would. */
const BROKEN = "data:image/png;base64,AAAA"

const meta = preview.meta({
  component: Favicon,
  args: { src: ICON, name: "acme.com", label: "acme.com" },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "acme.com" })).toBeInTheDocument()
  },
})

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

/** No icon: the first letter of the name, past a leading `www.`. */
export const Letter = meta.story({
  args: { src: undefined, name: "www.github.com" },
  render: renderSizes,
})

/** The letter replaces an icon that fails to load. */
export const Failed = meta.story({
  args: { src: BROKEN, size: "lg" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("A")).toBeInTheDocument()
  },
})

/** A glyph in place of the letter once the icon fails. */
export const CustomFallback = meta.story({
  args: { src: BROKEN, size: "lg", fallback: <InfoIcon className="size-4 text-ink-muted" /> },
})
