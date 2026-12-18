import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { readOpaqueTokens } from "./lib/color"
import { readDesignTokens } from "./lib/design-tokens"
import { TOKENS } from "./tokens"
import DESIGN_TOKENS from "./tokens.json"

const CSS = readFileSync(join(import.meta.dir, "tokens.css"), "utf8")

test("tokens.ts matches tokens.css; run `bun run tokens` in packages/ui when it does not", () => {
  expect(readOpaqueTokens(CSS)).toEqual(TOKENS)
})

test("tokens.json matches tokens.css; run `bun run tokens` in packages/ui when it does not", () => {
  const tailwindTheme = readFileSync(
    Bun.resolveSync("tailwindcss/theme.css", import.meta.dir),
    "utf8",
  )
  expect(readDesignTokens(CSS, tailwindTheme)).toEqual(DESIGN_TOKENS)
})

test("only the shared shadow levels and the special shapes reach Storybook and Figma", () => {
  expect(DESIGN_TOKENS.shadows.map(token => token.name)).toEqual([
    "shadow/resting",
    "shadow/raised",
    "shadow/overlay",
    "shadow/well",
    "shadow/knob",
    "shadow/drawer",
  ])
  for (const [name, level] of Object.entries({
    control: "resting",
    card: "resting",
    "card-hover": "raised",
    tooltip: "raised",
    popup: "overlay",
    modal: "overlay",
  })) {
    expect(CSS).toContain(`--shadow-${name}: var(--shadow-${level});`)
  }
})
