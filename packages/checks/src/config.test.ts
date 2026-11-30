import { afterEach, describe, expect, it } from "bun:test"
import { join } from "node:path"
import { defineConfig, findConfigFile, loadConfig } from "./config.js"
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
    const config = { comments: { prefixes: ["HS"] } }

    expect(defineConfig(config)).toBe(config)
  })
})

describe("findConfigFile", () => {
  it("should find the config in a parent directory", () => {
    fixture = createFixture({
      "underpin-checks.config.ts": "export default {}\n",
      "apps/api/src/index.ts": "",
    })

    expect(findConfigFile(join(fixture.root, "apps/api/src"))).toBe(
      join(fixture.root, "underpin-checks.config.ts"),
    )
  })

  it("should return undefined when no directory has one", () => {
    fixture = createFixture({ "src/index.ts": "" })

    expect(findConfigFile(join(fixture.root, "src"))).toBeUndefined()
  })
})

describe("loadConfig", () => {
  it("should load the default export", async () => {
    fixture = createFixture({ "underpin-checks.config.ts": "export default { colors: {} }\n" })

    expect(await loadConfig(join(fixture.root, "underpin-checks.config.ts"))).toEqual({
      colors: {},
    })
  })

  it("should throw a config error for a file that does not load", async () => {
    fixture = createFixture({ "underpin-checks.config.ts": "export default {\n" })

    expect(loadConfig(join(fixture.root, "underpin-checks.config.ts"))).rejects.toBeInstanceOf(
      ConfigError,
    )
  })
})
