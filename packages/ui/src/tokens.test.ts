import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { readOpaqueTokens } from "./lib/color"
import { TOKENS } from "./tokens"

test("tokens.ts matches styles.css; run `bun run tokens` in packages/ui when it does not", () => {
  const css = readFileSync(join(import.meta.dir, "styles.css"), "utf8")
  expect(readOpaqueTokens(css)).toEqual(TOKENS)
})
