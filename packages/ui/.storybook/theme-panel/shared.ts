/** What the Theme panel and its preview half share: ids, the global and the event. */

export const ADDON_ID = "underpin/theme-panel"
export const PANEL_ID = `${ADDON_ID}/panel`

/** The global the panel writes and the preview reads. An empty object is the stylesheet's own look. */
export const GLOBAL_KEY = "themePanel"

/** Sent by the preview with the stylesheet's own values, so the panel shows them as the defaults. */
export const DEFAULTS_EVENT = `${ADDON_ID}/defaults`

/** The settings a product overrides: the gray as two numbers, and the brand as one colour. */
export interface ThemeSettings {
  grayHue?: number
  grayChroma?: number
  /** The brand solid in light, as hex. The other brand tokens are derived from it. */
  brand?: string
}

export type ThemeDefaults = Required<ThemeSettings>
