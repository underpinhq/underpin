import "./preview.css"
import addonA11y from "@storybook/addon-a11y"
import addonDocs from "@storybook/addon-docs"
import addonThemes, { withThemeByDataAttribute } from "@storybook/addon-themes"
import { definePreview } from "@storybook/react-vite"
import MockDate from "mockdate"
import {
  routerParameters,
  settleAnimations,
  TooltipDocsContainer,
  withTooltips,
} from "./decorators"
import { shareDocsGlobals } from "./docs-globals"
import { FIXED_DATE } from "./fixtures"
import { themePanel } from "./theme-panel/preview"

shareDocsGlobals()

export default definePreview({
  addons: [
    settleAnimations(),
    addonA11y(),
    addonDocs(),
    addonThemes(),
    routerParameters(),
    themePanel(),
  ],
  // Every component gets a docs page: its props, then each story.
  tags: ["autodocs"],
  decorators: [
    withTooltips,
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
    // axe checks every story after it renders and its `play` passes, and a violation fails the
    // story test. A story that turns a rule off names the rule and says why in a comment.
    a11y: {
      test: "error",
      // WCAG 2.x A and AA only, so axe's best-practice and experimental rules stay out.
      options: { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      // Contrast is a design decision that Piotr reviews by eye, so the story tests leave
      // `color-contrast` out and enforce every other rule.
      config: { rules: [{ id: "color-contrast", enabled: false }] },
      // Base UI's focus guards: empty spans around an open popup, focusable and hidden from a
      // screen reader on purpose, that hand the focus on as Tab reaches them. axe reads them as
      // hidden content that takes focus. Every other element on the page is still checked.
      context: { exclude: ["[data-base-ui-focus-guard]"] },
    },
    docs: { container: TooltipDocsContainer },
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
