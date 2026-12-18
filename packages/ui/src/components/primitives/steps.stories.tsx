import { expect } from "storybook/test"
import preview from "../../../.storybook/preview"
import { Steps } from "./steps"

const meta = preview.meta({
  component: Steps,
  args: { current: 2, total: 4 },
  decorators: [
    Story => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Step 2 of 4")).toBeInTheDocument()
  },
})

export const FirstStep = meta.story({ args: { current: 1 } })

export const LastStep = meta.story({ args: { current: 4 } })

/** Values beyond the total mark every step complete. */
export const Complete = meta.story({
  args: { current: 5 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("All steps complete")).toBeInTheDocument()
  },
})
