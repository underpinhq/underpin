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
        component:
          "The type families, the type scale and the tracking values from `src/tokens.json`. Every size carries its line height, so `text-copy` alone is the agreed pair.",
      },
    },
  },
})

/** Inter for the interface, Geist Mono for machine strings: keys, IDs and snippets. */
export const Families = meta.story({ render: () => <FontFamilies /> })

/** Each text style at its size and line height, in pixels. */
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

/** Letter spacing, in em, so it scales with the text it sits on. */
export const Tracking = meta.story({ render: () => <TrackingBlock /> })
