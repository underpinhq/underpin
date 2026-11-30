import { describe, expect, it } from "bun:test"
import {
  buildGrepArgs,
  countMatches,
  MAX_ALLOW_LINE_LENGTH,
  parseGrepOutput,
  toJavaScriptPattern,
} from "./grep.js"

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

  it("should leave allowed patterns out of the command", () => {
    const args = buildGrepArgs({
      root: ".",
      pattern: "https?://",
      paths: ["src"],
      allow: ["href="],
      message: "found",
    })

    expect(args).toEqual(["grep", "-n", "-z", "-E", "-I", "-e", "https?://", "--", "src"])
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

describe("toJavaScriptPattern", () => {
  it("should translate POSIX classes into ranges", () => {
    expect(toJavaScriptPattern("https?://[[:alnum:]][^[:space:]]*")).toBe(
      String.raw`https?://[A-Za-z0-9][^\s]*`,
    )
  })

  it("should translate the punctuation and blank classes", () => {
    const punct = new RegExp(toJavaScriptPattern("^[[:punct:]]+$"))
    const blank = new RegExp(toJavaScriptPattern("^[[:blank:]]+$"))

    expect(punct.test("!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~")).toBe(true)
    expect(punct.test("a")).toBe(false)
    expect(blank.test(" \t")).toBe(true)
  })

  it("should keep an unknown class as written", () => {
    expect(toJavaScriptPattern("[[:word:]]")).toBe("[[:word:]]")
  })

  it("should keep a pattern without classes unchanged", () => {
    expect(toJavaScriptPattern(String.raw`Intl\.[A-Z][A-Za-z]+\(`)).toBe(
      String.raw`Intl\.[A-Z][A-Za-z]+\(`,
    )
  })
})

describe("countMatches", () => {
  it("should count the matches no allowed span overlaps", () => {
    const counts = countMatches('"https://a.com" "https://b.com"', /https:\/\/[a-z.]+/g, [
      /a\.com/g,
    ])

    expect(counts).toEqual({ total: 2, forbidden: 1 })
  })

  it("should not count an allowed span that only touches a match", () => {
    const counts = countMatches('href="https://a.com"', /https:\/\/[a-z.]+/g, [/href="/g])

    expect(counts).toEqual({ total: 1, forbidden: 1 })
  })

  it("should count a line over the length limit as one forbidden match", () => {
    const line = `${"a".repeat(MAX_ALLOW_LINE_LENGTH)} https://a.com`

    expect(countMatches(line, /https:\/\/[a-z.]+/g, [/a\.com/g])).toEqual({
      total: 1,
      forbidden: 1,
    })
  })

  it("should count nothing in a line without a match", () => {
    expect(countMatches("plain text", /https:/g, [])).toEqual({ total: 0, forbidden: 0 })
  })
})
