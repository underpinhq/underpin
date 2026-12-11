import type { Decorator } from "@storybook/react-vite"
import { definePreviewAddon } from "storybook/internal/csf"
import { addons } from "storybook/preview-api"
import { DEFAULT_BRAND, deriveBrandTokens } from "./brand"
import { DEFAULTS_EVENT, GLOBAL_KEY, type ThemeDefaults, type ThemeSettings } from "./shared"

const BRAND_PROPERTIES = Object.keys(deriveBrandTokens(DEFAULT_BRAND))

/** The stylesheet's own gray, read before the panel's first override. */
let defaults: ThemeDefaults | undefined

function readDefaults(): ThemeDefaults {
  const style = getComputedStyle(document.documentElement)
  return {
    grayHue: Number.parseFloat(style.getPropertyValue("--gray-hue")),
    grayChroma: Number.parseFloat(style.getPropertyValue("--gray-chroma")),
    brand: DEFAULT_BRAND,
  }
}

function setProperty(name: string, value: string | undefined) {
  const { style } = document.documentElement
  if (value === undefined) style.removeProperty(name)
  else style.setProperty(name, value)
}

/**
 * Sets the panel's choices on `<html>`, as a product's `:root` rule after the stylesheet's import
 * sets them: the two gray numbers, and the brand tokens derived from the picked colour. A value
 * left out falls back to the stylesheet's own.
 */
function applyTheme({ grayHue, grayChroma, brand }: ThemeSettings) {
  setProperty("--gray-hue", grayHue === undefined ? undefined : String(grayHue))
  setProperty("--gray-chroma", grayChroma === undefined ? undefined : String(grayChroma))

  const tokens: Record<string, string | undefined> = brand ? deriveBrandTokens(brand) : {}
  for (const name of BRAND_PROPERTIES) setProperty(name, tokens[name])
}

function withTheme(...[Story, { globals }]: Parameters<Decorator>) {
  if (!defaults) {
    defaults = readDefaults()
    addons.getChannel().emit(DEFAULTS_EVENT, defaults)
  }
  const settings: ThemeSettings = globals[GLOBAL_KEY] ?? {}
  applyTheme(settings)
  return <Story />
}

/**
 * The preview half of the Theme panel: it themes every story and docs page with the panel's
 * choices. The panel itself is in `manager.tsx`.
 */
export function themePanel() {
  return definePreviewAddon({
    decorators: [withTheme],
    initialGlobals: { [GLOBAL_KEY]: {} },
  })
}
