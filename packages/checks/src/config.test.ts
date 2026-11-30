import { afterEach, describe, expect, it } from "bun:test"
import { join } from "node:path"
import { ConfigError, defineConfig, findConfigFile, validateConfig } from "./config.js"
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

describe("validateConfig", () => {
  it("should accept a config with every check", () => {
    const config = {
      exclude: ["**/*.gen.ts"],
      comments: {},
      intl: {},
      colors: {},
      hosts: {},
      radius: {},
      names: {},
      imports: { entries: ["src/index.ts"] },
      custom: { sql: { pattern: "x", paths: ["src"], message: "x" } },
    }

    expect(validateConfig(config)).toBe(config)
  })

  it("should reject a value that is not an object", () => {
    expect(() => validateConfig(undefined)).toThrow(ConfigError)
    expect(() => validateConfig([])).toThrow(ConfigError)
  })

  it("should name the unknown keys", () => {
    expect(() => validateConfig({ coments: {}, colours: {} })).toThrow(
      "Unknown config keys: coments, colours.",
    )
  })

  it("should require the entry modules of the imports check", () => {
    expect(() => validateConfig({ imports: {} })).toThrow(ConfigError)
  })

  it("should reject a custom check without a pattern", () => {
    expect(() => validateConfig({ custom: { sql: { paths: ["src"], message: "x" } } })).toThrow(
      'Custom check "sql" needs a pattern, paths and a message.',
    )
  })

  it("should reject a custom check named like a built-in one", () => {
    expect(() =>
      validateConfig({ custom: { colors: { pattern: "x", paths: ["src"], message: "x" } } }),
    ).toThrow(ConfigError)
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
