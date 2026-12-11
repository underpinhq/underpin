import preview from "../preview"
import { Shadows as ShadowsBlock } from "./blocks"

const meta = preview.meta({
  title: "Foundations/Shadows",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The shadows from `src/tokens.json`, each built from its layers. A layer bound to a drop colour follows the theme, so switch the toolbar to dark to see them there.",
      },
    },
  },
})

/** Each shadow under a surface, with its layers as x, y, blur, spread and colour. */
export const Shadows = meta.story({ render: () => <ShadowsBlock /> })
