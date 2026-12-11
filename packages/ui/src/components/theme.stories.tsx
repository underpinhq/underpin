import preview from "../../.storybook/preview"
import { ThemeSelect } from "./theme"

/**
 * The control reads the theme the app stored. A story leaves it unclicked: a choice would
 * persist to `localStorage` and pin `data-theme` over the toolbar's theme for the next story.
 */
const meta = preview.meta({ component: ThemeSelect })

export const Default = meta.story()

/** One icon per theme, for a menu row with no room for the labels. */
export const Compact = meta.story({ args: { compact: true } })
