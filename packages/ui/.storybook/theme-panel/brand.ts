import { formatHex, type Oklch, type Rgb, THEMES, type Theme, toSrgb } from "../../src/lib/color"
import { TOKENS } from "../foundations/tokens"

/*
 * The brand tokens a product sets, derived from one picked colour. The stylesheet's own brand
 * tokens are the recipe: each one keeps its lightness offset and chroma ratio from the light
 * solid, so a picked colour gets an ink, a dark-theme solid and a tint in the same relation the
 * default brand has to its own. Then each is clamped against the canvas of its theme, so a very
 * light or very dark pick still gives readable ink and a visible solid. The edge and the first
 * chart series follow on their own.
 */

/** The custom properties the panel sets for the brand, as a product overrides them. */
export const BRAND_PROPERTIES = [
  "--color-brand",
  "--color-brand-ink",
  "--color-brand-subtle",
  "--color-brand-on",
] as const

type BrandProperty = (typeof BRAND_PROPERTIES)[number]

/** WCAG's minimum for text, which `-ink` meets on the canvas, as the stylesheet's own does. */
const TEXT_CONTRAST = 4.5

/** WCAG's minimum for a non-text mark, which the solid meets on the canvas. */
const MARK_CONTRAST = 3

/** The lightness step of the clamp's search: below what two neighbouring hex values differ by. */
const LIGHTNESS_STEP = 0.002

function readPaint(name: string): Record<Theme, { hex: string; alpha: number }> {
  const token = TOKENS.colors.find(color => color.name === name)
  if (!token) throw new Error(`${name} is not in tokens.json`)
  return token
}

function parseHex(hex: string): Rgb {
  const channels = hex.replace("#", "").match(/../g)
  if (channels?.length !== 3) throw new Error(`Not a six-digit hex colour: ${hex}`)
  return channels.map(channel => Number.parseInt(channel, 16) / 255) as Rgb
}

function toLinear(channel: number) {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

/** Gamma-encoded sRGB to OKLCH, the inverse of `toSrgb`. */
function toOklch(rgb: Rgb): Oklch {
  const [red, green, blue] = rgb.map(toLinear) as Rgb
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  const lightness = 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short
  const greenRed = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short
  const blueYellow = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short
  const chroma = Math.hypot(greenRed, blueYellow)
  const hue = chroma < 1e-4 ? 0 : ((Math.atan2(blueYellow, greenRed) * 180) / Math.PI + 360) % 360
  return { lightness, chroma, hue, alpha: 1 }
}

function luminance(rgb: Rgb) {
  const [red, green, blue] = rgb.map(toLinear) as Rgb
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** The WCAG contrast ratio of two opaque colours. */
function contrast(first: Rgb, second: Rgb) {
  const [lighter, darker] = [luminance(first), luminance(second)].toSorted((a, b) => b - a)
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05)
}

const WHITE: Rgb = [1, 1, 1]
const DEFAULT_SOLID = toOklch(parseHex(readPaint("color/brand").light.hex))

/** A default brand token in one theme, as an offset from the default light solid. */
function readStep(name: string, theme: Theme) {
  const step = toOklch(parseHex(readPaint(name)[theme].hex))
  return {
    lightness: step.lightness - DEFAULT_SOLID.lightness,
    chroma: DEFAULT_SOLID.chroma > 0 ? step.chroma / DEFAULT_SOLID.chroma : 1,
  }
}

function shift(picked: Oklch, name: string, theme: Theme): Oklch {
  const step = readStep(name, theme)
  return {
    ...picked,
    lightness: Math.min(1, Math.max(0, picked.lightness + step.lightness)),
    chroma: picked.chroma * step.chroma,
  }
}

/**
 * `color` moved away from `ground` in lightness, darker in light and lighter in dark, until it
 * reaches `ratio` against it. A colour that already does comes back unchanged.
 */
function clampContrast(color: Oklch, ground: Rgb, ratio: number, theme: Theme): Rgb {
  const direction = theme === "light" ? -1 : 1
  let current = color
  while (
    contrast(toSrgb(current), ground) < ratio &&
    current.lightness > 0 &&
    current.lightness < 1
  ) {
    current = { ...current, lightness: current.lightness + direction * LIGHTNESS_STEP }
  }
  return toSrgb(current)
}

/** The brand solid's default light hex, which the panel's picker starts at. */
export const DEFAULT_BRAND = readPaint("color/brand").light.hex

/**
 * The CSS a product would write for `hex`, as custom property values by name. The default pick
 * sets nothing, so the stylesheet's own brand tokens apply exactly.
 */
export function deriveBrandTokens(hex: string): Partial<Record<BrandProperty, string>> {
  if (hex.toLowerCase() === DEFAULT_BRAND) return {}

  const picked = toOklch(parseHex(hex))
  const ink = parseHex(readPaint("gray/12").light.hex)
  const canvas = readPaint("color/canvas")
  const subtle = readPaint("color/brand-subtle")

  const sides = THEMES.map(theme => {
    const ground = parseHex(canvas[theme].hex)
    const solid = clampContrast(
      theme === "light" ? picked : shift(picked, "color/brand", theme),
      ground,
      MARK_CONTRAST,
      theme,
    )
    const solidHex = formatHex(solid)
    // The text on the solid is white or the gray ink, whichever reads better on it, as the
    // stylesheet picks white in light and the ink in dark for its own brand.
    const onWhite = contrast(solid, WHITE) >= contrast(solid, ink)
    return {
      solid: solidHex,
      ink: formatHex(
        clampContrast(shift(picked, "color/brand-ink", theme), ground, TEXT_CONTRAST, theme),
      ),
      subtle: `color-mix(in oklab, ${solidHex} ${subtle[theme].alpha * 100}%, transparent)`,
      on: onWhite ? formatHex(WHITE) : "var(--gray-ink)",
    }
  })

  function pair(key: keyof (typeof sides)[number]) {
    return `light-dark(${sides.map(side => side[key]).join(", ")})`
  }

  return {
    "--color-brand": pair("solid"),
    "--color-brand-ink": pair("ink"),
    "--color-brand-subtle": pair("subtle"),
    "--color-brand-on": pair("on"),
  }
}
