import preview from "../../.storybook/preview"
import { SearchPreview } from "./search-preview"

/** The preview fills the width it is given, so each story gives it a form column's width. */
const meta = preview.meta({
  component: SearchPreview,
  args: {
    site: "Example",
    url: "https://www.example.test/categories/design-tools?ref=nav",
    title: "The best design tools for 2026",
    description:
      "A hand-picked list of design tools for product teams, from wireframes to handoff, with pricing and the open source alternatives for each.",
  },
  decorators: [
    Story => (
      <div className="w-140 max-w-[calc(100vw-2rem)]">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story()

/** No description: the title and the URL alone. */
export const WithoutDescription = meta.story({ args: { description: undefined } })

/** The title stops after one line and the description after two. */
export const LongText = meta.story({
  args: {
    title:
      "The best design tools for 2026: wireframes, prototypes, handoff, whiteboards and every open source alternative",
    description:
      "A hand-picked list of design tools for product teams, from wireframes to handoff, with pricing and the open source alternatives for each. Every entry lists its platforms, its licence, the date of its last release and the teams that use it, so a long description shows where a search engine would cut it.",
  },
})

/** Text that is not an absolute URL shows as it was given. */
export const RelativeUrl = meta.story({ args: { url: "/categories/design-tools" } })
