import { expect } from "storybook/test"
import preview from "../preview"
import { FontFamilies, TextStyles as TextStylesBlock, Tracking as TrackingBlock } from "./blocks"
import { TOKENS } from "./tokens"

const meta = preview.meta({
  title: "Foundations/Typography",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component: "Each text size includes its line height. Use `text-copy` for body text.",
      },
    },
  },
})

export const Families = meta.story({ render: () => <FontFamilies /> })

export const TextStyles = meta.story({
  name: "Text styles",
  render: () => <TextStylesBlock />,
  play: async ({ canvasElement }) => {
    for (const token of TOKENS.text) {
      const specimen = canvasElement.querySelector(`[data-specimen="${token.name}"]`)
      if (!specimen) throw new Error(`No specimen for ${token.name}`)
      await expect(getComputedStyle(specimen).fontSize).toBe(`${token.size}px`)
    }
  },
})

/** Tracking uses em units and scales with the text. */
export const Tracking = meta.story({ render: () => <TrackingBlock /> })
