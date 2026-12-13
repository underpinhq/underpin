import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  platform: "neutral",
  // Keep each image separate so apps can load it on demand.
  unbundle: true,
  // Match the .js and .d.ts paths in package.json.
  fixedExtension: false,
  // Leave minification to apps so stack traces keep readable names.
  minify: false,
  // Source maps would duplicate the embedded images.
  sourcemap: false,
  publint: { level: "error", strict: true },
  attw: { level: "error", profile: "esm-only" },
})
