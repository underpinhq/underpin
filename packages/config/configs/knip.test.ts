import { afterEach, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { defineKnipConfig } from "./knip.ts"

let root: string | undefined

afterEach(() => {
  if (root) {
    rmSync(root, { recursive: true, force: true })
  }

  root = undefined
})

function createRoot(files: string[] = []) {
  root = mkdtempSync(join(tmpdir(), "knip-preset-"))

  for (const file of files) {
    writeFileSync(join(root, file), "export default {}\n")
  }

  return root
}

describe("defineKnipConfig", () => {
  it("should return an empty config by default, so Knip's defaults apply", () => {
    expect(defineKnipConfig({ cwd: createRoot() })).toEqual({})
  })

  it("should pass every other Knip option through", () => {
    const config = defineKnipConfig({
      cwd: createRoot(),
      ignoreFiles: [".docs/**"],
      ignore: ["apps/app/public/embed.js"],
    })

    expect(config).toEqual({ ignoreFiles: [".docs/**"], ignore: ["apps/app/public/embed.js"] })
  })

  it("should turn off the export rules when exports is false", () => {
    expect(defineKnipConfig({ cwd: createRoot(), exports: false })).toEqual({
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
    const config = defineKnipConfig({
      cwd: createRoot(),
      exports: false,
      rules: { types: "warn", files: "error" },
    })

    expect(config.rules).toMatchObject({ exports: "off", types: "warn", files: "error" })
  })

  it("should report entry exports of internal packages", () => {
    const config = defineKnipConfig({
      cwd: createRoot(),
      internalPackages: ["packages/core", "packages/map"],
    })

    expect(config.workspaces).toEqual({
      "packages/core": { includeEntryExports: true },
      "packages/map": { includeEntryExports: true },
    })
  })

  it("should merge an internal package with its own workspace options", () => {
    const config = defineKnipConfig({
      cwd: createRoot(),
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
      cwd: createRoot(),
      internalPackages: ["packages/core"],
      workspaces: { "packages/core": { includeEntryExports: false } },
    })

    expect(config.workspaces?.["packages/core"]).toEqual({ includeEntryExports: false })
  })

  describe("underpin.config.ts", () => {
    it("should add the file to the root entries", () => {
      const config = defineKnipConfig({ cwd: createRoot(["underpin.config.ts"]) })

      expect(config.workspaces).toEqual({ ".": { entry: ["underpin.config.ts"] } })
    })

    it("should append the file to the root's own entries and keep its other options", () => {
      const config = defineKnipConfig({
        cwd: createRoot(["underpin.config.ts"]),
        workspaces: { ".": { entry: "scripts/*.ts", ignoreDependencies: ["sharp"] } },
      })

      expect(config.workspaces?.["."]).toEqual({
        entry: ["scripts/*.ts", "underpin.config.ts"],
        ignoreDependencies: ["sharp"],
      })
    })

    it("should not add the file twice", () => {
      const config = defineKnipConfig({
        cwd: createRoot(["underpin.config.ts"]),
        workspaces: { ".": { entry: ["underpin.config.ts"] } },
      })

      expect(config.workspaces?.["."]).toEqual({ entry: ["underpin.config.ts"] })
    })
  })
})
