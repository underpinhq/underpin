import { afterEach, describe, expect, it } from "bun:test"
import { join } from "node:path"
import { defineConfig, findConfig, loadConfig } from "./config.js"
import { ConfigError } from "./errors.js"
import type { Fixture } from "./testing.js"
import { createFixture } from "./testing.js"

let fixture: Fixture | undefined

afterEach(() => {
  fixture?.cleanup()
  fixture = undefined
})

function setup(files: Record<string, string>) {
  fixture = createFixture(files)

  return fixture.root
}

describe("defineConfig", () => {
  it("should return the config unchanged", () => {
    const config = { checks: { comments: { prefixes: ["HS"] } } }

    expect(defineConfig(config)).toBe(config)
  })

  it("should accept the 0.1 shape", () => {
    const config = { hosts: { allow: ["href="] } }

    expect(defineConfig(config)).toBe(config)
  })
})

describe("findConfig", () => {
  describe("happy paths", () => {
    it("should load the checks key of underpin.config.ts in a parent directory", async () => {
      const root = setup({
        "underpin.config.ts": "export default { checks: { colors: {} } }\n",
        "apps/api/src/index.ts": "",
      })

      expect(await findConfig(join(root, "apps/api/src"))).toEqual({
        path: join(root, "underpin.config.ts"),
        config: { colors: {} },
        legacy: false,
      })
    })

    it("should load the legacy underpin-checks.config.ts", async () => {
      const root = setup({ "underpin-checks.config.ts": "export default { colors: {} }\n" })

      expect(await findConfig(root)).toEqual({
        path: join(root, "underpin-checks.config.ts"),
        config: { colors: {} },
        legacy: true,
      })
    })

    it("should ignore the keys of other tools", async () => {
      const root = setup({
        "underpin.config.ts": 'export default { release: { tag: "v" }, checks: { radius: {} } }\n',
      })

      expect((await findConfig(root))?.config).toEqual({ radius: {} })
    })
  })

  describe("sad paths", () => {
    it("should throw a config error when both files exist", async () => {
      const root = setup({
        "underpin.config.ts": "export default { checks: {} }\n",
        "underpin-checks.config.ts": "export default {}\n",
      })

      await expect(findConfig(root)).rejects.toThrow(ConfigError)
    })

    it("should throw a config error when checks is null", async () => {
      const root = setup({ "underpin.config.ts": "export default { checks: null }\n" })

      await expect(findConfig(root)).rejects.toThrow("`checks` must be an object.")
    })

    it("should name the checks key in a validation error", async () => {
      const root = setup({ "underpin.config.ts": "export default { checks: { colours: {} } }\n" })

      await expect(findConfig(root)).rejects.toThrow("Unknown config key `checks.colours`.")
    })

    it("should throw a config error for a file that does not load", async () => {
      const root = setup({ "underpin.config.ts": "export default {\n" })

      await expect(findConfig(root)).rejects.toBeInstanceOf(ConfigError)
    })
  })

  describe("edge cases", () => {
    it("should walk past a package config without a checks key", async () => {
      const root = setup({
        "underpin.config.ts": "export default { checks: { hosts: { allow: ['a'] } } }\n",
        "packages/web/underpin.config.ts": "export default { lint: {} }\n",
      })

      expect(await findConfig(join(root, "packages/web"))).toEqual({
        path: join(root, "underpin.config.ts"),
        config: { hosts: { allow: ["a"] } },
        legacy: false,
      })
    })

    it("should take the closest directory with a checks config", async () => {
      const root = setup({
        "underpin-checks.config.ts": "export default {}\n",
        "apps/api/underpin.config.ts": "export default { checks: { radius: {} } }\n",
      })

      expect((await findConfig(join(root, "apps/api")))?.path).toBe(
        join(root, "apps/api/underpin.config.ts"),
      )
    })

    it("should read top-level check keys in underpin.config.ts as the legacy shape", async () => {
      const root = setup({ "underpin.config.ts": "export default { colors: {} }\n" })

      expect((await findConfig(root))?.legacy).toBe(true)
    })

    it("should return undefined when no directory has a checks config", async () => {
      const root = setup({ "underpin.config.ts": "export default { lint: {} }\n" })

      expect(await findConfig(root)).toBeUndefined()
    })
  })
})

describe("loadConfig", () => {
  describe("happy paths", () => {
    it("should load the checks key of a file under any name", async () => {
      const root = setup({ "tools/checks.ts": "export default { checks: { colors: {} } }\n" })

      expect(await loadConfig(join(root, "tools/checks.ts"))).toEqual({
        path: join(root, "tools/checks.ts"),
        config: { colors: {} },
        legacy: false,
      })
    })

    it("should read a 0.1 config under any name as the legacy shape", async () => {
      const root = setup({ "tools/checks.config.ts": "export default { hosts: {} }\n" })

      expect(await loadConfig(join(root, "tools/checks.config.ts"))).toEqual({
        path: join(root, "tools/checks.config.ts"),
        config: { hosts: {} },
        legacy: true,
      })
    })

    it("should read an empty underpin-checks.config.ts as the legacy shape", async () => {
      const root = setup({ "underpin-checks.config.ts": "export default {}\n" })

      expect((await loadConfig(join(root, "underpin-checks.config.ts"))).config).toEqual({})
    })
  })

  describe("sad paths", () => {
    it("should throw a config error for a file without a checks key", async () => {
      const root = setup({ "underpin.config.ts": "export default { other: 1 }\n" })

      await expect(loadConfig(join(root, "underpin.config.ts"))).rejects.toThrow(
        "has no `checks` key",
      )
    })

    it("should throw a config error for a default export that is not an object", async () => {
      const root = setup({ "underpin.config.ts": "export default 1\n" })

      await expect(loadConfig(join(root, "underpin.config.ts"))).rejects.toThrow(
        "must export a config object",
      )
    })
  })
})
