import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

type Rgb = [number, number, number]
type Theme = "light" | "dark"

interface Oklch {
  lightness: number
  chroma: number
  hue: number
  alpha: number
}

/**
 * WCAG 1.4.3 asks 4.5:1 of body text, which a badge's 11px label is. axe cannot check it in
 * happy-dom, which paints nothing, so this reads the tokens straight from the stylesheet and
 * does the colour maths.
 */
const STYLES = readFileSync(join(import.meta.dir, "styles.css"), "utf8")
const THEMES: Theme[] = ["light", "dark"]
// Every opaque surface body text sits on: the page, a card, a popup, a fill.
const SURFACES = ["canvas", "surface", "overlay", "fill"]

function parseOklch(value: string): Oklch {
  const [channels = "", alpha] = value.split("/")
  const [lightness = 0, chroma = 0, hue = 0] = channels.trim().split(/\s+/).map(Number)

  return { lightness, chroma, hue, alpha: alpha ? Number.parseFloat(alpha) / 100 : 1 }
}

/** The light and dark sides of a `light-dark(oklch(…), oklch(…))` declaration. */
function parsePair(name: string, value: string) {
  const match = value.match(/^light-dark\(\s*oklch\(([^)]+)\),\s*oklch\(([^)]+)\)\s*\)$/)
  if (!match?.[1] || !match[2]) throw new Error(`${name} is not a light-dark() oklch pair`)

  return { light: parseOklch(match[1]), dark: parseOklch(match[2]) }
}

/** A token's two sides, following `var()` to a gray step or another token. */
function getToken(name: string): Record<Theme, Oklch> {
  const value = STYLES.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim()
  if (!value) throw new Error(`--${name} is not declared`)

  const alias = value.match(/^var\(--([a-z0-9-]+)\)$/)?.[1]
  if (alias) return getToken(alias)

  // A token with one value for both themes.
  const single = value.match(/^oklch\(([^)]+)\)$/)?.[1]
  if (single) return { light: parseOklch(single), dark: parseOklch(single) }

  return parsePair(`--${name}`, value)
}

/** OKLCH to gamma-encoded sRGB in 0 to 1, clipped to the gamut. */
function toSrgb({ lightness, chroma, hue }: Oklch): Rgb {
  const radians = (hue * Math.PI) / 180
  const greenRed = chroma * Math.cos(radians)
  const blueYellow = chroma * Math.sin(radians)
  const long = (lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3
  const medium = (lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3
  const short = (lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3
  const linear = [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ]

  return linear.map(channel => {
    const clipped = Math.min(1, Math.max(0, channel))
    return clipped <= 0.0031308 ? 12.92 * clipped : 1.055 * clipped ** (1 / 2.4) - 0.055
  }) as Rgb
}

function luminance(rgb: Rgb) {
  const [red, green, blue] = rgb.map(channel =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  ) as Rgb

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(first: Rgb, second: Rgb) {
  const lighter = Math.max(luminance(first), luminance(second))
  const darker = Math.min(luminance(first), luminance(second))

  return (lighter + 0.05) / (darker + 0.05)
}

/** Every pairing of a text token with the surfaces it is read on that falls under `minimum`. */
function findFailures(texts: string[], surfaces: string[], minimum: number) {
  const failures: string[] = []

  for (const theme of THEMES) {
    for (const text of texts) {
      for (const surface of surfaces) {
        const ratio = contrast(
          toSrgb(getToken(`color-${text}`)[theme]),
          toSrgb(getToken(`color-${surface}`)[theme]),
        )
        if (ratio < minimum) failures.push(`${theme} ${text} on ${surface}: ${ratio.toFixed(2)}`)
      }
    }
  }

  return failures
}

describe("styles.css", () => {
  test("the colour maths matches known WCAG ratios", () => {
    const white = toSrgb({ lightness: 1, chroma: 0, hue: 0, alpha: 1 })
    const black = toSrgb({ lightness: 0, chroma: 0, hue: 0, alpha: 1 })

    expect(contrast(white, black)).toBeCloseTo(21, 1)
    expect(contrast(white, white)).toBe(1)
  })

  test("every ink reaches 4.5:1 on every surface, in both themes", () => {
    expect(findFailures(["ink", "ink-secondary", "ink-muted"], SURFACES, 4.5)).toEqual([])
  })

  test("every coloured -ink reaches 4.5:1 on the canvas and a card, in both themes", () => {
    const inks = ["brand-ink", "success-ink", "warning-ink", "danger-ink"]
    expect(findFailures(inks, ["canvas", "surface"], 4.5)).toEqual([])
  })

  test("the ink on each solid reaches 4.5:1 against it, in both themes", () => {
    const failures = [
      ["ink-inverse", "ink"],
      ["brand-on", "brand"],
      ["success-on", "success"],
      ["warning-on", "warning"],
      ["danger-on", "danger"],
    ].flatMap(([text = "", solid = ""]) => findFailures([text], [solid], 4.5))

    expect(failures).toEqual([])
  })

  test("each -ink reaches 4.5:1 on its own -subtle tint over a card, in both themes", () => {
    const failures: string[] = []

    for (const theme of THEMES) {
      const card = toSrgb(getToken("color-surface")[theme])

      for (const tone of ["brand", "success", "warning", "danger"]) {
        const tint = getToken(`color-${tone}-subtle`)[theme]
        const ink = toSrgb(getToken(`color-${tone}-ink`)[theme])
        // A translucent fill paints over the card: browsers blend in gamma-encoded sRGB.
        const fill = toSrgb(tint).map(
          (channel, index) => channel * tint.alpha + (card[index] ?? 0) * (1 - tint.alpha),
        ) as Rgb
        const ratio = contrast(ink, fill)
        if (ratio < 4.5) {
          failures.push(`${theme} ${tone}-ink on ${tone}-subtle: ${ratio.toFixed(2)}`)
        }
      }
    }

    expect(failures).toEqual([])
  })
})
