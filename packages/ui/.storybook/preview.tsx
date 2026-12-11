import "./preview.css"
import addonDocs from "@storybook/addon-docs"
import addonThemes, { withThemeByDataAttribute } from "@storybook/addon-themes"
import { definePreview } from "@storybook/react-vite"
import MockDate from "mockdate"
import { TooltipProvider } from "../src/components/tooltip"
import { routerParameters } from "./decorators"
import { FIXED_DATE } from "./fixtures"
import { themePanel } from "./theme-panel/preview"

export default definePreview({
  addons: [addonDocs(), addonThemes(), routerParameters(), themePanel()],
  // Every component gets a docs page: its props, then each story.
  tags: ["autodocs"],
  decorators: [
    // A product mounts the provider at its root: it holds the one tooltip popup every
    // `Tooltip` and disabled reason opens.
    Story => (
      <TooltipProvider>
        <Story />
      </TooltipProvider>
    ),
    // The toolbar's theme sets `data-theme` on `<html>`, as `useTheme` does in a product, and
    // the stylesheet turns it into `color-scheme`. System leaves the attribute empty, which no
    // theme rule matches, so `color-scheme: light dark` follows the OS.
    withThemeByDataAttribute({
      themes: { system: "", light: "light", dark: "dark" },
      defaultTheme: "light",
      attributeName: "data-theme",
    }),
  ],
  // Every story runs on the same day, so a relative time, a calendar or a dated chart renders
  // the same on every run. A story that needs another day sets its own in `beforeEach`.
  beforeEach() {
    MockDate.set(FIXED_DATE)
    return () => MockDate.reset()
  },
  initialGlobals: { backgrounds: { value: "canvas" } },
  parameters: {
    layout: "centered",
    // The grounds a component sits on, from the tokens, so each follows the theme switch.
    backgrounds: {
      options: {
        canvas: { name: "Canvas", value: "var(--color-canvas)" },
        surface: { name: "Surface", value: "var(--color-surface)" },
        well: { name: "Well", value: "var(--color-well)" },
      },
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
})
