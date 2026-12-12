import { expect } from "storybook/test"
import preview from "../preview"
import { Shadows as ShadowsBlock } from "./blocks"
import { TOKENS } from "./tokens"

const meta = preview.meta({
  title: "Foundations/Shadows",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Choose a shadow by how far the surface sits above the page. Switch the toolbar theme to compare light and dark.",
      },
    },
  },
})

export const Shadows = meta.story({
  render: () => <ShadowsBlock />,
  play: async ({ canvasElement }) => {
    for (const token of TOKENS.shadows) {
      const sample = canvasElement.querySelector(`[data-specimen="${token.name}"]`)
      if (!sample) throw new Error(`No specimen for ${token.name}`)
      const shadow = getComputedStyle(sample).boxShadow
      await expect(shadow).not.toBe("none")
      await expect(shadow.includes("inset")).toBe(token.layers.some(layer => layer.inset))
    }
  },
})
