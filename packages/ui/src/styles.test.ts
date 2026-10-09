import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

type Rgb = [number, number, number]

interface Oklch {
  lightness: number
  chroma: number
  hue: number
  alpha: number
}

/**
 * WCAG 1.4.11 asks 3:1 of a control's boundary. axe cannot check it in happy-dom, which paints
 * nothing, so this reads the tokens straight from the stylesheet and does the colour maths.
 */
const STYLES = readFileSync(join(import.meta.dir, "styles.css"), "utf8")
const SURFACES = ["card", "background", "popover", "muted"]

function parseOklch(value: string): Oklch {
  const [channels = "", alpha] = value.split("/")
  const [lightness = 0, chroma = 0, hue = 0] = channels.trim().split(/\s+/).map(Number)

  return { lightness, chroma, hue, alpha: alpha ? Number.parseFloat(alpha) / 100 : 1 }
}

/** The light and dark sides of a `light-dark(oklch(…), oklch(…))` token. */
function getToken(name: string) {
  const match = STYLES.match(
    new RegExp(
      `--color-${name}:\\s*light-dark\\(\\s*oklch\\(([^)]+)\\),\\s*oklch\\(([^)]+)\\)\\s*\\)`,
    ),
  )
  if (!match?.[1] || !match[2]) throw new Error(`--color-${name} is not a light-dark() oklch pair`)

  return { light: parseOklch(match[1]), dark: parseOklch(match[2]) }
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

/** The colour a translucent edge paints over a surface: browsers blend in gamma-encoded sRGB. */
function composite(edge: Oklch, surface: Oklch): Rgb {
  const top = toSrgb(edge)
  const bottom = toSrgb(surface)

  return top.map(
    (channel, index) => channel * edge.alpha + (bottom[index] ?? 0) * (1 - edge.alpha),
  ) as Rgb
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

/** A surface token may alias another (`--color-muted` is `var(--color-secondary)`). */
function getSurface(name: string) {
  const alias = STYLES.match(new RegExp(`--color-${name}:\\s*var\\(--color-([a-z-]+)\\)`))
  return getToken(alias?.[1] ?? name)
}

describe("styles.css", () => {
  test("the colour maths matches known WCAG ratios", () => {
    const white = toSrgb({ lightness: 1, chroma: 0, hue: 0, alpha: 1 })
    const black = toSrgb({ lightness: 0, chroma: 0, hue: 0, alpha: 1 })

    expect(contrast(white, black)).toBeCloseTo(21, 1)
    expect(contrast(white, white)).toBe(1)
  })

  test("--color-control-edge reaches 3:1 on every surface a control sits on, in both themes", () => {
    const edge = getToken("control-edge")

    for (const theme of ["light", "dark"] as const) {
      for (const name of SURFACES) {
        const surface = getSurface(name)[theme]
        const ratio = contrast(composite(edge[theme], surface), toSrgb(surface))

        expect({ theme, name, passes: ratio >= 3 }).toEqual({ theme, name, passes: true })
      }
    }
  })
})
