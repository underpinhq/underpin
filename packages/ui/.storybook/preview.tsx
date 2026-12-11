import "./preview.css"
import addonDocs from "@storybook/addon-docs"
import addonThemes, { withThemeByDataAttribute } from "@storybook/addon-themes"
import { definePreview } from "@storybook/react-vite"

export default definePreview({
  addons: [addonDocs(), addonThemes()],
  // Every component gets a docs page: its props, then each story.
  tags: ["autodocs"],
  decorators: [
    // The toolbar's theme sets `data-theme` on `<html>`, as `useTheme` does in a product, and
    // the stylesheet turns it into `color-scheme`. System leaves the attribute empty, which no
    // theme rule matches, so `color-scheme: light dark` follows the OS.
    withThemeByDataAttribute({
      themes: { system: "", light: "light", dark: "dark" },
      defaultTheme: "light",
      attributeName: "data-theme",
    }),
  ],
  parameters: {
    layout: "centered",
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
})
