import { afterEach, describe, expect, it } from "bun:test"
import { checkNames } from "./names.js"
import type { Fixture } from "./testing.js"
import { createFixture } from "./testing.js"

const TSCONFIG = JSON.stringify({
  compilerOptions: { strict: true, noEmit: true, types: [], lib: ["ESNext"] },
  include: ["src"],
})

let fixture: Fixture | undefined

afterEach(() => {
  fixture?.cleanup()
  fixture = undefined
})

function setup(files: Record<string, string>) {
  fixture = createFixture({ "packages/core/tsconfig.json": TSCONFIG, ...files })

  return fixture.root
}

describe("checkNames", () => {
  describe("happy paths", () => {
    it("should pass names that match their return types", () => {
      const root = setup({
        "packages/core/src/users.ts": [
          "export function getUser(id: string) { return { id } }",
          "export async function findUser(id: string) { return id ? { id } : undefined }",
          "export const findPlan = (name: string): string | null => (name ? name : null)",
        ].join("\n"),
      })

      const result = checkNames(root, {})

      expect(result.findings).toEqual([])
      expect(result.summary).toBe("1 file checked")
    })

    it("should skip compound verbs and names that are not lookups", () => {
      const root = setup({
        "packages/core/src/users.ts": [
          "export function findOrCreateUser(id: string) { return { id } }",
          "export function getter() { return undefined }",
        ].join("\n"),
      })

      expect(checkNames(root, {}).findings).toEqual([])
    })
  })

  describe("sad paths", () => {
    it("should flag a get* function that may return nothing", () => {
      const root = setup({
        "packages/core/src/users.ts": [
          "const users = new Map<string, string>()",
          "export function getUser(id: string) { return users.get(id) }",
        ].join("\n"),
      })

      expect(checkNames(root, {}).findings).toEqual([
        {
          file: "packages/core/src/users.ts",
          line: 2,
          message: "getUser may return undefined or null: name it find*",
        },
      ])
    })

    it("should flag a find* function that always returns, through a promise", () => {
      const root = setup({
        "packages/core/src/users.ts": "export const findUser = async () => ({ id: 1 })\n",
      })

      expect(checkNames(root, {}).findings).toEqual([
        {
          file: "packages/core/src/users.ts",
          line: 1,
          message: "findUser always returns a value: name it get*",
        },
      ])
    })
  })

  describe("edge cases", () => {
    it("should skip test files and excluded globs", () => {
      const root = setup({
        "packages/core/src/users.test.ts": "export function getUser() { return undefined }\n",
        "packages/core/src/users.e2e.ts": "export function getUser() { return undefined }\n",
      })

      expect(checkNames(root, { exclude: ["**/*.e2e.ts"] }).findings).toEqual([])
    })

    it("should keep an allowed contract name", () => {
      const root = setup({
        "packages/core/src/index.ts":
          "export function getAttributionId(): string | undefined { return }\n",
      })

      const result = checkNames(root, { allow: ["packages/core/src/index.ts:getAttributionId"] })

      expect(result.findings).toEqual([])
    })

    it("should skip a function whose return type is any", () => {
      const root = setup({
        "packages/core/src/a.ts": "export function getValue(input: any) { return input.value }\n",
      })

      expect(checkNames(root, {}).findings).toEqual([])
    })

    it("should read only the projects the globs match", () => {
      const root = setup({
        "packages/core/src/a.ts": "export function getValue() { return undefined }\n",
      })

      expect(checkNames(root, { projects: ["apps/*/tsconfig.json"] }).findings).toEqual([])
    })
  })
})
