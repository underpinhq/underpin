import { rm } from "node:fs/promises"
import { relative, resolve } from "node:path"
import { build as bundle } from "esbuild"
import { build } from "tsdown"
import { beforeAll, describe, expect, it } from "vitest"

const root = resolve(import.meta.dirname, "..")

// Build inside the package so imports and `sideEffects` resolve as they do in `dist`.
const outDir = resolve(root, "node_modules/.cache/tree-shaking")

/** Keep identifiers intact so assertions can find unused exports by name. */
async function bundleExport(name: string) {
  const result = await bundle({
    stdin: { contents: `export { ${name} } from "./index.js"`, resolveDir: outDir },
    // The metafile's input paths are relative to this directory, wherever the test runs from.
    absWorkingDir: root,
    bundle: true,
    format: "esm",
    metafile: true,
    minifySyntax: true,
    minifyWhitespace: true,
    write: false,
    logLevel: "silent",
  })

  const code = result.outputFiles[0]!.text
  const output = Object.values(result.metafile.outputs)[0]!

  const modules = Object.entries(output.inputs)
    .filter(([path, { bytesInOutput }]) => bytesInOutput > 0 && path !== "<stdin>")
    .map(([path]) => relative(outDir, resolve(root, path)))
    .sort()

  return { code, modules, bytes: new TextEncoder().encode(code).length }
}

beforeAll(async () => {
  await rm(outDir, { recursive: true, force: true })
  await build({
    config: resolve(root, "tsdown.config.ts"),
    cwd: root,
    outDir,
    dts: false,
    sourcemap: false,
    publint: false,
    attw: false,
    report: false,
    logLevel: "silent",
  })
}, 30_000)

describe("tree shaking", () => {
  it("bundles sumBy on its own", async () => {
    const { code, modules, bytes } = await bundleExport("sumBy")

    expect(bytes).toBeLessThan(1024)
    expect(code).not.toContain("slugify")
    expect(code).not.toContain("transliterate")
    expect(modules).toEqual(["array/array.js"])
  })

  it("bundles formatNumber with the bounded cache and nothing else", async () => {
    const { code, modules, bytes } = await bundleExport("formatNumber")

    expect(bytes).toBeLessThan(1024)
    expect(code).toContain("createBoundedCache")
    expect(code).not.toContain("slugify")
    expect(code).not.toContain("transliterate")
    expect(modules).toEqual(["format/format.js", "internal/cache.js"])
  })

  it("bundles getClientIp without the URL helpers", async () => {
    const { code, modules } = await bundleExport("getClientIp")

    expect(code).toContain("CLOUDFLARE_IP_RANGES")
    expect(code).not.toContain("HTTP_PROTOCOL")
    expect(code).not.toContain("slugify")
    expect(modules).toEqual(["array/array.js", "helpers/helpers.js", "http/http.js"])
  })

  it("bundles formatDisplayUrl without the IP helpers", async () => {
    const { code, modules } = await bundleExport("formatDisplayUrl")

    expect(code).toContain("fbclid")
    expect(code).not.toContain("CLOUDFLARE_IP_RANGES")
    expect(code).not.toContain("slugify")
    expect(modules).toEqual(["http/http.js", "internal/url.js"])
  })
})
