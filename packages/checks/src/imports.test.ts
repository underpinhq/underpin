import { afterEach, describe, expect, it } from "bun:test"
import { ConfigError } from "./errors.js"
import { checkImports } from "./imports.js"
import type { Fixture } from "./testing.js"
import { createFixture } from "./testing.js"

let fixture: Fixture | undefined

afterEach(() => {
  fixture?.cleanup()
  fixture = undefined
})

describe("checkImports", () => {
  describe("happy paths", () => {
    it("should follow relative imports and pass when every import resolves", async () => {
      fixture = createFixture({
        "apps/api/src/index.ts":
          'import { app } from "./app"\nimport path from "node:path"\napp(path)\n',
        "apps/api/src/app.ts":
          'import "bun:test"\nexport function app(value: unknown) { return value }\n',
      })

      const result = await checkImports(fixture.root, { entries: ["apps/api/src/index.ts"] })

      expect(result.findings).toEqual([])
      expect(result.summary).toBe("2 modules resolved")
    })

    it("should skip type-only imports", async () => {
      fixture = createFixture({
        "src/index.ts":
          'import type { Missing } from "not-installed"\nexport const value: Missing = 1\n',
      })

      const result = await checkImports(fixture.root, { entries: ["src/index.ts"] })

      expect(result.findings).toEqual([])
    })
  })

  describe("sad paths", () => {
    it("should report an import that does not resolve, with its line", async () => {
      fixture = createFixture({
        "src/index.ts": 'import "./setup"\n',
        "src/setup.ts": 'export const a = 1\n\nimport { z } from "zod-not-declared"\nz()\n',
      })

      const result = await checkImports(fixture.root, { entries: ["src/index.ts"] })

      expect(result.findings).toEqual([
        { file: "src/setup.ts", line: 3, message: 'cannot resolve "zod-not-declared"' },
      ])
    })

    it("should throw a config error for a missing entry module", async () => {
      fixture = createFixture({ "src/index.ts": "" })

      await expect(checkImports(fixture.root, { entries: ["src/main.ts"] })).rejects.toBeInstanceOf(
        ConfigError,
      )
    })
  })

  describe("edge cases", () => {
    it("should read a module imported from two places once", async () => {
      fixture = createFixture({
        "src/index.ts": 'import "./a"\nimport "./b"\n',
        "src/a.ts": 'import "./shared"\n',
        "src/b.ts": 'import "./shared"\n',
        "src/shared.ts": "export {}\n",
      })

      const result = await checkImports(fixture.root, { entries: ["src/index.ts"] })

      expect(result.summary).toBe("4 modules resolved")
    })
  })
})
