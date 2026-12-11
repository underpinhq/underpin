import { fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { FileIcon } from "../lib/icons"
import { Button } from "./button"
import { NotFound } from "./not-found"

const meta = preview.meta({
  component: NotFound,
  args: { className: "w-120" },
})

export const Default = meta.story({})

/** The app hands over its own way home, usually its router's link, and a glyph over the title. */
export const WithAction = meta.story({
  args: {
    icon: <FileIcon />,
    action: (
      <Button size="sm" onClick={fn()}>
        Back to dashboard
      </Button>
    ),
  },
})

export const CustomText = meta.story({
  args: {
    icon: <FileIcon />,
    title: "Report not found",
    description: "It was deleted, or the link has a typo.",
  },
})
