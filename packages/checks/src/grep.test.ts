import { describe, expect, it } from "bun:test"
import { buildGrepArgs, parseGrepOutput } from "./grep.js"

describe("buildGrepArgs", () => {
  it("should search tracked text files with an extended pattern", () => {
    const args = buildGrepArgs({ root: ".", pattern: "a|b", paths: ["src"], message: "found" })

    expect(args).toEqual(["grep", "-n", "-z", "-E", "-I", "-e", "a|b", "--", "src"])
  })

  it("should search binary files without -I when asked", () => {
    const args = buildGrepArgs({
      root: ".",
      pattern: "https?://",
      paths: ["src"],
      binary: true,
      message: "found",
    })

    expect(args).not.toContain("-I")
  })

  it("should ignore case when asked", () => {
    const args = buildGrepArgs({
      root: ".",
      pattern: "#fff",
      paths: ["src"],
      ignoreCase: true,
      message: "found",
    })

    expect(args).toContain("-i")
  })

  it("should subtract allowed lines with --and --not", () => {
    const args = buildGrepArgs({
      root: ".",
      pattern: "https?://",
      paths: ["src"],
      allow: ["href=", String.raw`\.invalid`],
      message: "found",
    })

    expect(args).toEqual([
      "grep",
      "-n",
      "-z",
      "-E",
      "-I",
      "-e",
      "https?://",
      "--and",
      "--not",
      "-e",
      String.raw`(href=)|(\.invalid)`,
      "--",
      "src",
    ])
  })

  it("should turn excluded paths into negative pathspecs", () => {
    const args = buildGrepArgs({
      root: ".",
      pattern: "x",
      paths: ["apps/web/src"],
      exclude: ["**/*.test.ts", "apps/web/src/lib/api.ts"],
      message: "found",
    })

    expect(args.slice(-3)).toEqual(["apps/web/src", ":!**/*.test.ts", ":!apps/web/src/lib/api.ts"])
  })
})

describe("parseGrepOutput", () => {
  it("should read the path, line and text of each match", () => {
    const output = 'apps/web/src/a.ts\u000012\u0000  const url = "https://example.com"\n'

    expect(parseGrepOutput(output, "absolute URL")).toEqual([
      {
        file: "apps/web/src/a.ts",
        line: 12,
        message: "absolute URL",
        text: 'const url = "https://example.com"',
      },
    ])
  })

  it("should read a binary match without a line", () => {
    expect(parseGrepOutput("Binary file assets/a.woff2 matches\n", "absolute URL")).toEqual([
      { file: "assets/a.woff2", message: "absolute URL (binary file)" },
    ])
  })

  it("should keep a colon in the path", () => {
    const output = "docs/a:b.ts\u00003\u0000x\n"

    expect(parseGrepOutput(output, "found")[0]?.file).toBe("docs/a:b.ts")
  })

  it("should return no findings for empty output", () => {
    expect(parseGrepOutput("", "found")).toEqual([])
  })
})
