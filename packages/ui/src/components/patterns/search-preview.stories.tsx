import { withStoryWidth } from "../../../.storybook/decorators"
import preview from "../../../.storybook/preview"
import { SearchPreview } from "./search-preview"

const meta = preview.meta({
  component: SearchPreview,
  args: {
    site: "Example",
    url: "https://www.example.test/categories/design-tools?ref=nav",
    title: "The best design tools for 2026",
    description:
      "A hand-picked list of design tools for product teams, from wireframes to handoff, with pricing and the open source alternatives for each.",
  },
  decorators: [withStoryWidth("w-140")],
})

export const Default = meta.story()

export const WithoutDescription = meta.story({ args: { description: undefined } })

/** Titles truncate after one line and descriptions after two. */
export const LongText = meta.story({
  args: {
    title:
      "The best design tools for 2026: wireframes, prototypes, handoff, whiteboards and every open source alternative",
    description:
      "A hand-picked list of design tools for product teams, from wireframes to handoff, with pricing and the open source alternatives for each. Every entry lists its platforms, its licence, the date of its last release and the teams that use it, so a long description shows where a search engine would cut it.",
  },
})

/** Relative URLs appear exactly as supplied. */
export const RelativeUrl = meta.story({ args: { url: "/categories/design-tools" } })
