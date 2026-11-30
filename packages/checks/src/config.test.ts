import { afterEach, describe, expect, it } from "bun:test"
import { join } from "node:path"
import { defineConfig, findConfigFile, getConfigFile, loadConfig } from "./config.js"
import { ConfigError } from "./errors.js"
import type { Fixture } from "./testing.js"
import { createFixture } from "./testing.js"

let fixture: Fixture | undefined

afterEach(() => {
  fixture?.cleanup()
  fixture = undefined
})

describe("defineConfig", () => {
  it("should return the config unchanged", () => {
    const config = { checks: { comments: { prefixes: ["HS"] } } }

    expect(defineConfig(config)).toBe(config)
  })
})

describe("getConfigFile", () => {
  it("should read a file named underpin.config.ts as the new shape", () => {
    expect(getConfigFile("/repo/underpin.config.ts")).toEqual({
      path: "/repo/underpin.config.ts",
      legacy: false,
    })
  })

  it("should read a file named underpin-checks.config.ts as the legacy shape", () => {
    expect(getConfigFile("/repo/underpin-checks.config.ts").legacy).toBe(true)
  })

  it("should read any other file name as the new shape", () => {
    expect(getConfigFile("/repo/checks.ts").legacy).toBe(false)
  })
})

describe("findConfigFile", () => {
  describe("happy paths", () => {
    it("should find underpin.config.ts in a parent directory", () => {
      fixture = createFixture({
        "underpin.config.ts": "export default {}\n",
        "apps/api/src/index.ts": "",
      })

      expect(findConfigFile(join(fixture.root, "apps/api/src"))).toEqual({
        path: join(fixture.root, "underpin.config.ts"),
        legacy: false,
      })
    })

    it("should find the legacy underpin-checks.config.ts", () => {
      fixture = createFixture({ "underpin-checks.config.ts": "export default {}\n" })

      expect(findConfigFile(fixture.root)).toEqual({
        path: join(fixture.root, "underpin-checks.config.ts"),
        legacy: true,
      })
    })
  })

  describe("sad paths", () => {
    it("should throw a config error when both files exist", () => {
      fixture = createFixture({
        "underpin.config.ts": "export default {}\n",
        "underpin-checks.config.ts": "export default {}\n",
      })

      expect(() => findConfigFile(fixture?.root ?? "")).toThrow(ConfigError)
    })
  })

  describe("edge cases", () => {
    it("should take the closest directory with either file", () => {
      fixture = createFixture({
        "underpin-checks.config.ts": "export default {}\n",
        "apps/api/underpin.config.ts": "export default {}\n",
      })

      expect(findConfigFile(join(fixture.root, "apps/api"))?.path).toBe(
        join(fixture.root, "apps/api/underpin.config.ts"),
      )
    })

    it("should return undefined when no directory has one", () => {
      fixture = createFixture({ "src/index.ts": "" })

      expect(findConfigFile(join(fixture.root, "src"))).toBeUndefined()
    })
  })
})

describe("loadConfig", () => {
  describe("happy paths", () => {
    it("should load the checks key of underpin.config.ts", async () => {
      fixture = createFixture({
        "underpin.config.ts": "export default { checks: { colors: {} } }\n",
      })
      const file = { path: join(fixture.root, "underpin.config.ts"), legacy: false }

      expect(await loadConfig(file)).toEqual({ colors: {} })
    })

    it("should load the top level of the legacy file", async () => {
      fixture = createFixture({ "underpin-checks.config.ts": "export default { colors: {} }\n" })
      const file = { path: join(fixture.root, "underpin-checks.config.ts"), legacy: true }

      expect(await loadConfig(file)).toEqual({ colors: {} })
    })
  })

  describe("sad paths", () => {
    it("should throw a config error for a file that does not load", async () => {
      fixture = createFixture({ "underpin.config.ts": "export default {\n" })
      const file = { path: join(fixture.root, "underpin.config.ts"), legacy: false }

      expect(loadConfig(file)).rejects.toBeInstanceOf(ConfigError)
    })

    it("should name the checks key in a validation error", async () => {
      fixture = createFixture({
        "underpin.config.ts": "export default { checks: { colours: {} } }\n",
      })
      const file = { path: join(fixture.root, "underpin.config.ts"), legacy: false }

      expect(loadConfig(file)).rejects.toThrow("Unknown config key `checks.colours`.")
    })

    it("should throw a config error when checks is not an object", async () => {
      fixture = createFixture({ "underpin.config.ts": "export default { checks: [] }\n" })
      const file = { path: join(fixture.root, "underpin.config.ts"), legacy: false }

      expect(loadConfig(file)).rejects.toThrow("`checks` must be an object.")
    })
  })

  describe("edge cases", () => {
    it("should ignore the keys of other tools", async () => {
      fixture = createFixture({
        "underpin.config.ts": 'export default { release: { tag: "v" }, checks: { radius: {} } }\n',
      })
      const file = { path: join(fixture.root, "underpin.config.ts"), legacy: false }

      expect(await loadConfig(file)).toEqual({ radius: {} })
    })

    it("should return an empty checks config when the key is missing", async () => {
      fixture = createFixture({ "underpin.config.ts": "export default { release: {} }\n" })
      const file = { path: join(fixture.root, "underpin.config.ts"), legacy: false }

      expect(await loadConfig(file)).toEqual({})
    })
  })
})
