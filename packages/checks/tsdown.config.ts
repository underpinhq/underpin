import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts", "src/cli.ts"],
  format: "esm",
  platform: "node",
  // Emit `.js` and `.d.ts`, as the exports and the bin expect. The package is ESM-only.
  fixedExtension: false,
  minify: false,
  // `src/` ships with the package, so maps point at it instead of embedding the source again.
  sourcemap: true,
  outputOptions: { sourcemapExcludeSources: true },
  dts: { sourcemap: true },
  publint: { level: "error", strict: true },
  attw: { level: "error", profile: "esm-only" },
})
