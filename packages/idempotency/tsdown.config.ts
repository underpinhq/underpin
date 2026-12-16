import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts", "src/http.ts", "src/postgres.ts", "src/testing.ts"],
  format: "esm",
  platform: "node",
  fixedExtension: false,
  minify: false,
  sourcemap: true,
  outputOptions: { sourcemapExcludeSources: true },
  dts: { sourcemap: true },
  publint: { level: "error", strict: true },
  attw: { level: "error", profile: "esm-only" },
})
