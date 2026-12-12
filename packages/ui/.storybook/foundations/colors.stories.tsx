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
          "Choose a token by its role. Swatches follow the Theme panel, while printed values describe the default theme. Use the copy button for the CSS variable.",
      },
    },
  },
})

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

export const Semantic = meta.story({
  render: () => <SemanticColors />,
  play: async ({ canvasElement }) => {
    const names = SEMANTIC_GROUPS.flatMap(group => group.tokens.map(token => token.name))
    await expectSwatchesPainted(canvasElement, names)
  },
})

/** Use `-ink` for text, `-subtle` for a tint, `-edge` around the tint and `-on` for text on a solid. */
export const Roles = meta.story({
  render: () => <RoleColors />,
  play: async ({ canvasElement }) => {
    const names = ROLES.flatMap(role => role.tokens.map(token => token.name))
    await expectSwatchesPainted(canvasElement, names)
  },
})

/** Use semantic tokens in components. The gray ramp defines their underlying colours. */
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

// Theme overrides affect the whole document, so keep this example off the shared docs page.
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
