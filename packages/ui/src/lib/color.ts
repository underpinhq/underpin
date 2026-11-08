/*
 * The stylesheet's colour tokens read as data, for the places that cannot run CSS: an email, an
 * Open Graph image, a JSON config. `styles.css` stays the only place a colour is written.
 */

export type Rgb = [number, number, number]
export type Theme = "light" | "dark"

export interface Oklch {
  lightness: number
  chroma: number
  hue: number
  alpha: number
}

export const THEMES: Theme[] = ["light", "dark"]

function parseOklch(value: string): Oklch {
  const [channels = "", alpha] = value.split("/")
  const [lightness = 0, chroma = 0, hue = 0] = channels.trim().split(/\s+/).map(Number)

  return { lightness, chroma, hue, alpha: alpha ? Number.parseFloat(alpha) / 100 : 1 }
}

/** A token's two sides, following `var()` to a gray step or another token. */
export function readToken(css: string, name: string): Record<Theme, Oklch> {
  const value = css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim()
  if (!value) throw new Error(`--${name} is not declared`)

  const alias = value.match(/^var\(--([a-z0-9-]+)\)$/)?.[1]
  if (alias) return readToken(css, alias)

  // A token with one value for both themes.
  const single = value.match(/^oklch\(([^)]+)\)$/)?.[1]
  if (single) return { light: parseOklch(single), dark: parseOklch(single) }

  const pair = value.match(/^light-dark\(\s*oklch\(([^)]+)\),\s*oklch\(([^)]+)\)\s*\)$/)
  if (!pair?.[1] || !pair[2]) throw new Error(`--${name} is not an oklch value or pair`)

  return { light: parseOklch(pair[1]), dark: parseOklch(pair[2]) }
}

/** OKLCH to gamma-encoded sRGB in 0 to 1, clipped to the gamut. */
export function toSrgb({ lightness, chroma, hue }: Oklch): Rgb {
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

export function formatHex(rgb: Rgb) {
  return `#${rgb
    .map(channel =>
      Math.round(channel * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`
}

/** `color` at `alpha` over `ground`, mixed in gamma-encoded sRGB as a browser blends a paint. */
function blend(color: Rgb, alpha: number, ground: Rgb): Rgb {
  return color.map((channel, index) => channel * alpha + (ground[index] ?? 0) * (1 - alpha)) as Rgb
}

/**
 * Every opaque colour token and gray step as hex, per theme. A translucent edge is the hex it
 * makes over a card's surface, which is where code that cannot blend (an email) draws its lines.
 * Any other translucent token (a `-subtle` tint) or a mix (the scrim) has no single hex and is
 * left out.
 */
export function readOpaqueTokens(css: string): Record<Theme, Record<string, string>> {
  const names = [...css.matchAll(/--((?:color|gray)-[a-z0-9-]+):/g)].map(match => match[1] ?? "")
  const tokens: Record<Theme, Record<string, string>> = { light: {}, dark: {} }
  const surface = readToken(css, "color-surface")

  for (const name of new Set(names)) {
    let value: Record<Theme, Oklch>
    try {
      value = readToken(css, name)
    } catch {
      continue
    }

    const key = name.replace(/^color-/, "")
    const translucent = value.light.alpha < 1 || value.dark.alpha < 1
    if (translucent && !key.startsWith("edge")) continue

    for (const theme of THEMES) {
      const color = toSrgb(value[theme])
      tokens[theme][key] = formatHex(
        translucent ? blend(color, value[theme].alpha, toSrgb(surface[theme])) : color,
      )
    }
  }

  return tokens
}
