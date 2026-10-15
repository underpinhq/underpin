import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { readOpaqueTokens, THEMES, type Theme } from "../src/lib/color"

// Writes `src/tokens.ts`, the stylesheet's opaque colours as hex for code that cannot read CSS.
// `tokens.test.ts` fails while the file lags behind the stylesheet.
const root = join(import.meta.dir, "..")
const tokens = readOpaqueTokens(readFileSync(join(root, "src/styles.css"), "utf8"))

function formatTheme(theme: Theme) {
  const entries = Object.entries(tokens[theme]).map(([name, hex]) => `    "${name}": "${hex}",`)
  return [`  ${theme}: {`, ...entries, "  },"]
}

const source = [
  "// Generated from styles.css by `bun run tokens`. Edit the stylesheet, then run it.",
  "",
  "export const TOKENS = {",
  ...THEMES.flatMap(formatTheme),
  "} as const",
  "",
].join("\n")

writeFileSync(join(root, "src/tokens.ts"), source)
