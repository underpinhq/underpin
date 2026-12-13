import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts", "src/prisma.ts", "src/pg-boss.ts"],
  format: "esm",
  platform: "node",
  // Match the `.js` and `.d.ts` paths in package exports.
  fixedExtension: false,
  // Keep function names readable in stack traces.
  minify: false,
  // Source maps can reference the packaged `src/` files directly.
  sourcemap: true,
  outputOptions: { sourcemapExcludeSources: true },
  dts: { sourcemap: true },
  publint: { level: "error", strict: true },
  attw: { level: "error", profile: "esm-only" },
})
