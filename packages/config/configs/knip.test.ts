import { describe, expect, it } from "bun:test"
import { defineKnipConfig } from "./knip.ts"

describe("defineKnipConfig", () => {
  it("should return an empty config by default, so Knip's defaults apply", () => {
    expect(defineKnipConfig()).toEqual({})
  })

  it("should pass every other Knip option through", () => {
    const config = defineKnipConfig({
      ignoreFiles: [".docs/**"],
      ignore: ["apps/app/public/embed.js"],
    })

    expect(config).toEqual({ ignoreFiles: [".docs/**"], ignore: ["apps/app/public/embed.js"] })
  })

  it("should turn off the export rules when exports is false", () => {
    expect(defineKnipConfig({ exports: false })).toEqual({
      rules: {
        exports: "off",
        types: "off",
        nsExports: "off",
        nsTypes: "off",
        enumMembers: "off",
        duplicates: "off",
      },
    })
  })

  it("should let explicit rules win over the export preset", () => {
    const config = defineKnipConfig({ exports: false, rules: { types: "warn", files: "error" } })

    expect(config.rules).toMatchObject({ exports: "off", types: "warn", files: "error" })
  })

  it("should report entry exports of internal packages", () => {
    const config = defineKnipConfig({ internalPackages: ["packages/core", "packages/map"] })

    expect(config.workspaces).toEqual({
      "packages/core": { includeEntryExports: true },
      "packages/map": { includeEntryExports: true },
    })
  })

  it("should merge an internal package with its own workspace options", () => {
    const config = defineKnipConfig({
      internalPackages: ["packages/core"],
      workspaces: {
        "packages/core": { ignore: ["fixtures/**"] },
        "packages/database": { ignoreDependencies: ["@prisma/client"] },
      },
    })

    expect(config.workspaces).toEqual({
      "packages/core": { includeEntryExports: true, ignore: ["fixtures/**"] },
      "packages/database": { ignoreDependencies: ["@prisma/client"] },
    })
  })

  it("should keep an explicit includeEntryExports of false", () => {
    const config = defineKnipConfig({
      internalPackages: ["packages/core"],
      workspaces: { "packages/core": { includeEntryExports: false } },
    })

    expect(config.workspaces?.["packages/core"]).toEqual({ includeEntryExports: false })
  })
})
