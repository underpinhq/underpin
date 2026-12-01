import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test"
import { join } from "node:path"
import { main } from "./cli.js"
import type { Fixture } from "./testing.js"
import { createFixture } from "./testing.js"

const CONFIG = `export default {
  checks: {
    comments: { prefixes: ["HS"] },
    colors: {},
  },
}
`

function getLegacyWarning(file: string) {
  return `${file} holds the checks at its top level, which is deprecated: move them into the \`checks\` key of underpin.config.ts. A later release stops reading this shape.`
}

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
  mock.restore()
  fixture?.cleanup()
  fixture = undefined
})

function setup(files: Record<string, string>) {
  fixture = createFixture({ "underpin.config.ts": CONFIG, ...files })

  return join(fixture.root, "underpin.config.ts")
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
      fixture = createFixture({ "underpin.config.ts": "export default { checks: {} }\n" })

      expect(await main(["all", "--config", join(fixture.root, "underpin.config.ts")])).toBe(2)
    })

    it("should name the check when it fails without findings", async () => {
      fixture = createFixture({
        "underpin.config.ts":
          'export default { checks: { custom: { broken: { pattern: "(unclosed", paths: ["src"], message: "x" } } } }\n',
        "src/a.ts": "x\n",
      })

      const run = main(["broken", "--config", join(fixture.root, "underpin.config.ts")])

      await expect(run).rejects.toThrow("broken: git grep failed")
    })

    it("should exit with 2 without a check name", async () => {
      expect(await main([])).toBe(2)
    })

    it("should throw a config error when both config files exist", async () => {
      fixture = createFixture({
        "underpin.config.ts": CONFIG,
        "underpin-checks.config.ts": "export default {}\n",
      })
      spyOn(process, "cwd").mockReturnValue(fixture.root)

      await expect(main(["all"])).rejects.toThrow(
        "Both underpin.config.ts and underpin-checks.config.ts exist",
      )
    })
  })

  describe("legacy config file", () => {
    it("should run the legacy file with a deprecation warning", async () => {
      fixture = createFixture({
        "underpin-checks.config.ts": "export default { colors: {} }\n",
        "src/a.ts": "const color = 1\n",
      })
      spyOn(process, "cwd").mockReturnValue(fixture.root)

      expect(await main(["all"])).toBe(0)
      expect(errors).toEqual([getLegacyWarning("underpin-checks.config.ts")])
      expect(output).toEqual(["colors: ok"])
    })

    it("should warn when --config names a 0.1 config under another name", async () => {
      fixture = createFixture({ "tools/checks.config.ts": "export default { colors: {} }\n" })

      expect(await main(["--list", "--config", join(fixture.root, "tools/checks.config.ts")])).toBe(
        0,
      )
      expect(errors).toEqual([getLegacyWarning("checks.config.ts")])
      expect(output).toEqual(["colors"])
    })

    it("should not warn for underpin.config.ts", async () => {
      const config = setup({})

      await main(["--list", "--config", config])

      expect(errors).toEqual([])
    })
  })

  describe("edge cases", () => {
    it("should use the root config from a package with its own underpin.config.ts", async () => {
      fixture = createFixture({
        "underpin.config.ts": CONFIG,
        "packages/web/underpin.config.ts": "export default { lint: {} }\n",
        "packages/web/src/a.ts": "// HS-12\n",
      })
      spyOn(process, "cwd").mockReturnValue(join(fixture.root, "packages/web"))

      expect(await main(["comments"])).toBe(1)
    })

    it("should exit with 2 when no config has a checks key", async () => {
      fixture = createFixture({ "underpin.config.ts": "export default { lint: {} }\n" })
      spyOn(process, "cwd").mockReturnValue(fixture.root)

      expect(await main(["all"])).toBe(2)
      expect(errors[0]).toStartWith("No underpin.config.ts with a `checks` key found")
    })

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
