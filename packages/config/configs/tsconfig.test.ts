import { describe, expect, it } from "bun:test"
import base from "./tsconfig/base.json" with { type: "json" }
import library from "./tsconfig/library.json" with { type: "json" }
import react from "./tsconfig/react.json" with { type: "json" }

describe("tsconfig bases", () => {
  it("should type-check only, strictly, for a bundler", () => {
    expect(base.compilerOptions).toMatchObject({
      strict: true,
      noEmit: true,
      noUncheckedIndexedAccess: true,
      moduleResolution: "Bundler",
    })
  })

  it("should build the React base on the base", () => {
    expect(react).toMatchObject({ extends: "./base.json", compilerOptions: { jsx: "react-jsx" } })
  })

  it("should build the library base on the base, with isolated declarations", () => {
    expect(library).toMatchObject({
      extends: "./base.json",
      compilerOptions: { declaration: true, isolatedDeclarations: true },
    })
  })
})
