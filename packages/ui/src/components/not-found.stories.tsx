import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { FileIcon } from "../lib/icons"
import { Button } from "./button"
import { NotFound } from "./not-found"

const meta = preview.meta({
  component: NotFound,
  // The page's card fills its column, so each story gives it one.
  decorators: [
    Story => (
      <div className="w-120">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({})

/** The app hands over its own way home, usually its router's link, and a glyph over the title. */
export const WithAction = meta.type<{ args: { onBack: () => void } }>().story({
  args: { icon: <FileIcon />, onBack: fn() },
  render: ({ onBack, ...args }) => (
    <NotFound
      {...args}
      action={
        <Button size="sm" onClick={onBack}>
          Back to dashboard
        </Button>
      }
    />
  ),
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Back to dashboard" }))
    await expect(args.onBack).toHaveBeenCalledOnce()
  },
})

export const CustomText = meta.story({
  args: {
    icon: <FileIcon />,
    title: "Report not found",
    description: "It was deleted, or the link has a typo.",
  },
})
