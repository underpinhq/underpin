import type { DesignTokens } from "../../src/lib/design-tokens"
import tokens from "../../src/tokens.json"

/**
 * The tokens the foundations pages show, as `bun run tokens` wrote them from the stylesheet. The
 * pages read every name, value and description from here, so a token change reaches them with
 * no edit.
 */
export const TOKENS: DesignTokens = tokens

export type ColorToken = DesignTokens["colors"][number]
export type ShadowToken = DesignTokens["shadows"][number]

/**
 * `color/ink-muted` to `ink-muted`, the name a Tailwind class carries, and `gray/1` to `gray-1`,
 * the custom property's own name.
 */
export function toShortName(name: string) {
  return name.replace(/^color\//, "").replace("/", "-")
}

/** `color/drop` to `var(--color-drop)`, for a shadow layer bound to a colour token. */
function toCssVariable(name: string) {
  return `var(--${name.replace("/", "-")})`
}

/** The gray ramp: the primitives under every neutral token, which components never use. */
export const GRAY_STEPS = TOKENS.colors.filter(token => token.name.startsWith("gray/"))

/** The suffixes every coloured role takes, after its solid: `brand-ink`, `danger-on`. */
export const ROLE_VARIANTS = ["ink", "subtle", "edge", "on"] as const

/**
 * The coloured roles (brand and the states), found as every token that has the full set of
 * variants. Each is the solid followed by its variants, in `ROLE_VARIANTS` order.
 */
export const ROLES = TOKENS.colors
  .filter(token =>
    ROLE_VARIANTS.every(variant =>
      TOKENS.colors.some(other => other.name === `${token.name}-${variant}`),
    ),
  )
  .map(solid => ({
    name: toShortName(solid.name),
    description: solid.description,
    tokens: [
      solid,
      ...ROLE_VARIANTS.flatMap(variant =>
        TOKENS.colors.filter(token => token.name === `${solid.name}-${variant}`),
      ),
    ],
  }))

const ROLE_TOKENS = new Set(ROLES.flatMap(role => role.tokens.map(token => token.name)))

/**
 * Every other colour token, in the stylesheet's order, grouped by the comment that explains it:
 * tokens declared under one comment share a group and its description.
 */
export const SEMANTIC_GROUPS = TOKENS.colors
  .filter(token => token.name.startsWith("color/") && !ROLE_TOKENS.has(token.name))
  .reduce<{ description?: string; tokens: ColorToken[] }[]>((groups, token) => {
    const last = groups.at(-1)
    if (last && last.description === token.description) last.tokens.push(token)
    else groups.push({ description: token.description, tokens: [token] })
    return groups
  }, [])

/** A shadow token's `box-shadow`, built from its layers so each one follows its colour token. */
export function toBoxShadow({ layers }: ShadowToken) {
  return layers
    .map(layer => {
      const color = layer.variable
        ? toCssVariable(layer.variable)
        : `color-mix(in oklab, ${layer.light.hex} ${layer.light.alpha * 100}%, transparent)`
      const lengths = [layer.offsetX, layer.offsetY, layer.blur, layer.spread]
        .map(length => `${length}px`)
        .join(" ")
      return `${layer.inset ? "inset " : ""}${lengths} ${color}`
    })
    .join(", ")
}
