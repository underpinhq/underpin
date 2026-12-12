import preview from "../preview"
import { Radius as RadiusBlock, Spacing as SpacingBlock } from "./blocks"

const meta = preview.meta({
  title: "Foundations/Spacing and radius",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component: "For nested corners, use the next smaller radius on the inner element.",
      },
    },
  },
})

/** The `control` step matches the height of a medium control. */
export const Spacing = meta.story({ render: () => <SpacingBlock /> })

export const Radius = meta.story({ render: () => <RadiusBlock /> })
