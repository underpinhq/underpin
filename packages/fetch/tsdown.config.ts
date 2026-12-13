import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  platform: "node",
  // Match the .js and .d.ts paths in package.json.
  fixedExtension: false,
  // Keep names readable in stack traces.
  minify: false,
  // Source maps can reference the files we ship in src/.
  sourcemap: true,
  outputOptions: { sourcemapExcludeSources: true },
  dts: { sourcemap: true },
  publint: { level: "error", strict: true },
  attw: { level: "error", profile: "esm-only" },
})
