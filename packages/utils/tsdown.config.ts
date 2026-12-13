import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  platform: "neutral",
  // The wildcard export relies on one output file per module.
  unbundle: true,
  // Leave minification to consumers so stack traces keep readable names.
  minify: false,
  // `src/` ships with the package, so maps point at it instead of embedding the source again.
  sourcemap: true,
  outputOptions: { sourcemapExcludeSources: true },
  dts: { sourcemap: true },
  publint: { level: "error", strict: true },
  attw: { level: "error", profile: "esm-only" },
})
