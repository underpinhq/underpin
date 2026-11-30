import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test"
import { join } from "node:path"
import { main } from "./cli.js"
import type { Fixture } from "./testing.js"
import { createFixture } from "./testing.js"

const CONFIG = `export default {
  comments: { prefixes: ["HS"] },
  colors: {},
}
`

let fixture: Fixture | undefined
let output: string[]
let errors: string[]

beforeEach(() => {
  output = []
  errors = []
  spyOn(console, "log").mockImplementation((message: string) => {
    output.push(message)
  })
  spyOn(console, "error").mockImplementation((message: string) => {
    errors.push(message)
  })
})

afterEach(() => {
  fixture?.cleanup()
  fixture = undefined
})

function setup(files: Record<string, string>) {
  fixture = createFixture({ "underpin-checks.config.ts": CONFIG, ...files })

  return join(fixture.root, "underpin-checks.config.ts")
}

describe("main", () => {
  describe("happy paths", () => {
    it("should exit with 0 when every configured check passes", async () => {
      const config = setup({ "src/a.ts": "// Plain comment.\n" })

      expect(await main(["all", "--config", config])).toBe(0)
      expect(output).toEqual(["comments: ok", "colors: ok"])
    })

    it("should list the configured checks", async () => {
      const config = setup({})

      expect(await main(["--list", "--config", config])).toBe(0)
      expect(output).toEqual(["comments\ncolors"])
    })
  })

  describe("sad paths", () => {
    it("should exit with 1 and print file:line for each finding", async () => {
      const config = setup({ "src/a.ts": '// HS-12\nconst color = "#fff"\n' })

      expect(await main(["comments", "--config", config])).toBe(1)
      expect(errors).toEqual([
        "src/a.ts:1  issue ID, pull request number or agent marker in a comment\n    // HS-12",
        "comments: 1 finding\n",
      ])
    })

    it("should exit with 2 for an unknown check", async () => {
      const config = setup({})

      expect(await main(["spelling", "--config", config])).toBe(2)
      expect(errors).toEqual(["Unknown check: spelling. Run underpin-checks --help for the list."])
    })

    it("should exit with 2 for an unknown check next to all, before running anything", async () => {
      const config = setup({ "src/a.ts": "// HS-12\n" })

      expect(await main(["all", "typo", "--config", config])).toBe(2)
      expect(errors).toEqual(["Unknown check: typo. Run underpin-checks --help for the list."])
      expect(output).toEqual([])
    })

    it("should exit with 2 for all when the config turns on no checks", async () => {
      fixture = createFixture({ "underpin-checks.config.ts": "export default {}\n" })

      expect(await main(["all", "--config", join(fixture.root, "underpin-checks.config.ts")])).toBe(
        2,
      )
    })

    it("should name the check when it fails without findings", async () => {
      fixture = createFixture({
        "underpin-checks.config.ts":
          'export default { custom: { broken: { pattern: "(unclosed", paths: ["src"], message: "x" } } }\n',
        "src/a.ts": "x\n",
      })

      const run = main(["broken", "--config", join(fixture.root, "underpin-checks.config.ts")])

      expect(run).rejects.toThrow("broken: git grep failed")
    })

    it("should exit with 2 without a check name", async () => {
      expect(await main([])).toBe(2)
    })
  })

  describe("edge cases", () => {
    it("should run a check once when all and its name both list it", async () => {
      const config = setup({ "src/a.ts": "// Plain comment.\n" })

      expect(await main(["all", "comments", "--config", config])).toBe(0)
      expect(output).toEqual(["comments: ok", "colors: ok"])
    })

    it("should run a check the config leaves out when named", async () => {
      const config = setup({ "src/a.ts": "new Intl.NumberFormat()\n" })

      expect(await main(["intl", "--config", config])).toBe(1)
    })
  })
})
