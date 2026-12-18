import preview from "../../../.storybook/preview"
import { ThemeSelect } from "./theme"

// Clicking would persist the theme to `localStorage` and override the toolbar in later stories.
const meta = preview.meta({ component: ThemeSelect })

export const Default = meta.story()

export const Compact = meta.story({ args: { compact: true } })
