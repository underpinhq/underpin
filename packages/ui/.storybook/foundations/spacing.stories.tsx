import preview from "../preview"
import { Radius as RadiusBlock, Spacing as SpacingBlock } from "./blocks"

const meta = preview.meta({
  title: "Foundations/Spacing and radius",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The spacing steps and the corner radii, from `src/tokens.json`. A part inset into its parent takes the next radius down, so the corners nest.",
      },
    },
  },
})

/** The steps the library draws with, and `control`, the height of a medium control. */
export const Spacing = meta.story({ render: () => <SpacingBlock /> })

/** Each radius on a box, with its value in pixels. */
export const Radius = meta.story({ render: () => <RadiusBlock /> })
