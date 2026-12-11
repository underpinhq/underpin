import { expect } from "storybook/test"
import preview from "../preview"
import { GrayRamp, RoleColors, SemanticColors } from "./blocks"
import { GRAY_STEPS, ROLE_VARIANTS, ROLES, SEMANTIC_GROUPS, TOKENS } from "./tokens"

const meta = preview.meta({
  title: "Foundations/Colors",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Every colour token from `src/tokens.json`, in light and dark side by side. A component uses the token that names its job. The button beside a name copies its CSS variable. The swatches follow the Theme panel. The printed values and the descriptions, which come from the stylesheet's comments, describe the default theme.",
      },
    },
  },
})

/** Each swatch is painted with the live CSS variable, so a token that does not resolve fails. */
async function expectSwatchesPainted(root: HTMLElement, names: string[]) {
  // An element with no background, read the way the browser reports transparent.
  const probe = document.createElement("div")
  root.append(probe)
  const unpainted = getComputedStyle(probe).backgroundColor
  probe.remove()

  for (const name of names) {
    const swatches = root.querySelectorAll<HTMLElement>(`[data-swatch="${name}"]`)
    await expect(swatches.length).toBeGreaterThan(0)
    for (const swatch of swatches) {
      await expect(getComputedStyle(swatch).backgroundColor).not.toBe(unpainted)
    }
  }
}

/** The surfaces, ink, fills, edges and the rest, each group under the comment that explains it. */
export const Semantic = meta.story({
  render: () => <SemanticColors />,
  play: async ({ canvasElement }) => {
    const names = SEMANTIC_GROUPS.flatMap(group => group.tokens.map(token => token.name))
    await expectSwatchesPainted(canvasElement, names)
  },
})

/** Brand and the states. Each has a solid, `-ink` for text, `-subtle` for a tint, `-edge` around the tint and `-on` for text on the solid. */
export const Roles = meta.story({
  render: () => <RoleColors />,
  play: async ({ canvasElement }) => {
    const names = ROLES.flatMap(role => role.tokens.map(token => token.name))
    await expectSwatchesPainted(canvasElement, names)
  },
})

/** The primitives under every neutral token. A component never uses a step directly. */
export const Gray = meta.story({
  name: "Gray ramp",
  render: () => <GrayRamp />,
  play: async ({ canvasElement }) => {
    await expectSwatchesPainted(
      canvasElement,
      GRAY_STEPS.map(token => token.name),
    )
  },
})

const SUCCESS = TOKENS.colors.find(token => token.name === "color/success")

/**
 * The Theme panel's choices as a story sets them: a blue gray at three times the chroma, and the
 * success green as the brand. Left off the docs page, whose stories share one `<html>`.
 */
export const CustomTheme = meta.story({
  name: "Custom theme",
  tags: ["!autodocs"],
  globals: { themePanel: { grayHue: 250, grayChroma: 3, brand: SUCCESS?.light.hex } },
  render: () => <RoleColors />,
  play: async ({ canvasElement }) => {
    const { style } = document.documentElement
    await expect(style.getPropertyValue("--gray-hue")).toBe("250")
    await expect(style.getPropertyValue("--gray-chroma")).toBe("3")

    // The picked colour is the brand solid in light, so the light swatch paints it exactly.
    const swatch = canvasElement.querySelector('[data-theme="light"] [data-swatch="color/brand"]')
    if (!swatch) throw new Error("No light brand swatch")
    const probe = document.createElement("div")
    probe.style.backgroundColor = SUCCESS?.light.hex ?? ""
    canvasElement.append(probe)
    const picked = getComputedStyle(probe).backgroundColor
    probe.remove()
    await expect(getComputedStyle(swatch).backgroundColor).toBe(picked)
  },
})

/**
 * Not a page: proves the three stories above show every colour token in `tokens.json` once, and
 * that each role holds its solid and every variant. Hidden from the sidebar and the docs page.
 */
export const Coverage = meta.story({
  tags: ["!autodocs", "!dev"],
  render: () => <p className="text-copy text-ink-muted">Every colour token sits on one page.</p>,
  play: async () => {
    const shown = [
      ...SEMANTIC_GROUPS.flatMap(group => group.tokens),
      ...ROLES.flatMap(role => role.tokens),
      ...GRAY_STEPS,
    ].map(token => token.name)
    await expect(shown.toSorted()).toEqual(TOKENS.colors.map(token => token.name).toSorted())

    await expect(ROLES.length).toBeGreaterThan(0)
    for (const role of ROLES) {
      await expect(role.tokens.map(token => token.name)).toEqual([
        `color/${role.name}`,
        ...ROLE_VARIANTS.map(variant => `color/${role.name}-${variant}`),
      ])
    }
  },
})
