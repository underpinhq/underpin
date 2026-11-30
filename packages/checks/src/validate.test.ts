import { describe, expect, it } from "bun:test"
import { ConfigError } from "./errors.js"
import { validateConfig } from "./validate.js"

describe("validateConfig", () => {
  describe("happy paths", () => {
    it("should accept a config with every check and option", () => {
      const config = {
        exclude: ["**/*.gen.ts"],
        comments: { prefixes: ["HS"], markers: ["ponytail:"], binary: true },
        intl: { paths: ["src"], exclude: ["src/lib/format.ts"], message: "use lib/format.ts" },
        colors: {},
        hosts: { allow: ["href="] },
        radius: { paths: ["apps/www/src"] },
        names: {
          projects: ["apps/*/tsconfig.json"],
          exclude: ["**/*.e2e.ts"],
          allow: ["a.ts:getA"],
        },
        imports: { entries: ["src/index.ts"] },
        custom: { sql: { pattern: "x", paths: ["src"], message: "x", ignoreCase: true } },
      }

      expect(validateConfig(config)).toBe(config)
    })

    it("should accept an empty config", () => {
      expect(validateConfig({})).toEqual({})
    })
  })

  describe("sad paths", () => {
    it("should reject a value that is not an object", () => {
      expect(() => validateConfig(undefined)).toThrow(ConfigError)
      expect(() => validateConfig([])).toThrow(ConfigError)
    })

    it("should name an unknown top-level key", () => {
      expect(() => validateConfig({ coments: {} })).toThrow("Unknown config key `coments`.")
    })

    it("should name an unknown option of a check", () => {
      expect(() => validateConfig({ comments: { prefix: ["HS"] } })).toThrow(
        "Unknown option `comments.prefix`.",
      )
    })

    it("should reject a string where a list belongs", () => {
      expect(() => validateConfig({ intl: { paths: "src" } })).toThrow(
        "`intl.paths` must be an array of non-empty strings.",
      )
    })

    it("should reject a check that is not an object", () => {
      expect(() => validateConfig({ colors: true })).toThrow("`colors` must be an object.")
    })

    it("should reject a top-level exclude that is not a list", () => {
      expect(() => validateConfig({ exclude: "**/*.gen.ts" })).toThrow(ConfigError)
    })

    it("should require the entry modules of the imports check", () => {
      expect(() => validateConfig({ imports: {} })).toThrow("`imports.entries` is required.")
    })

    it("should reject an empty list of entry modules", () => {
      expect(() => validateConfig({ imports: { entries: [] } })).toThrow(
        "`imports.entries` must list at least one entry module.",
      )
    })

    it("should reject a custom check without a pattern", () => {
      expect(() => validateConfig({ custom: { sql: { paths: ["src"], message: "x" } } })).toThrow(
        "`custom.sql.pattern` is required.",
      )
    })

    it("should reject an empty custom pattern", () => {
      const config = { custom: { sql: { pattern: "", paths: ["src"], message: "x" } } }

      expect(() => validateConfig(config)).toThrow(
        "`custom.sql.pattern` must be a non-empty string.",
      )
    })

    it("should reject a custom check named like a built-in one", () => {
      expect(() =>
        validateConfig({ custom: { colors: { pattern: "x", paths: ["src"], message: "x" } } }),
      ).toThrow('Custom check "colors" uses a reserved name.')
    })
  })

  describe("edge cases", () => {
    it("should accept an option set to undefined", () => {
      expect(() => validateConfig({ hosts: { allow: undefined } })).not.toThrow()
    })
  })
})
