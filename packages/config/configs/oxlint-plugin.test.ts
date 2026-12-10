import { expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

// oxlint's RuleTester refuses to run under Bun, so a rule runs through the CLI on a fixture.
function lintFixture(code: string, rule: string) {
  const directory = mkdtempSync(join(tmpdir(), "underpin-lint-"))
  const config = {
    jsPlugins: [join(import.meta.dir, "oxlint-plugin.ts")],
    categories: { correctness: "off" },
    rules: { [`underpin/${rule}`]: "error" },
  }

  try {
    writeFileSync(join(directory, ".oxlintrc.json"), JSON.stringify(config))
    writeFileSync(join(directory, "fixture.ts"), code)
    const result = Bun.spawnSync(
      ["bunx", "oxlint", "-c", join(directory, ".oxlintrc.json"), "-f", "unix", directory],
      { cwd: import.meta.dir },
    )
    return result.stdout
      .toString()
      .split("\n")
      .filter(line => line.includes(`underpin(${rule})`))
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

function findReportedLines(code: string) {
  return lintFixture(code, "no-hugeicons-root").map(line => Number(line.split(":")[1]))
}

test("reports an import, a re-export and a dynamic import from the Hugeicons package root", () => {
  const code = [
    'import { Add01Icon } from "@hugeicons/core-free-icons"',
    'import * as icons from "@hugeicons/core-free-icons"',
    'export { Tick02Icon } from "@hugeicons/core-free-icons"',
    'export * from "@hugeicons/core-free-icons"',
    'const lazy = import("@hugeicons/core-free-icons")',
  ].join("\n")

  expect(findReportedLines(code)).toEqual([1, 2, 3, 4, 5])
})

test("allows a glyph module and other Hugeicons packages", () => {
  const code = [
    'import Add01Icon from "@hugeicons/core-free-icons/Add01Icon"',
    'export { default as Tick02Icon } from "@hugeicons/core-free-icons/Tick02Icon"',
    'import { HugeiconsIcon } from "@hugeicons/react"',
    'const lazy = import("@hugeicons/core-free-icons/Cancel01Icon")',
    "export const count = 1",
  ].join("\n")

  expect(findReportedLines(code)).toEqual([])
})
