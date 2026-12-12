import { defineConfig } from "tsdown"

export default defineConfig({
  entry: [
    "src/user-agent/user-agent.ts",
    "src/bots/bots.ts",
    "src/geo/geo.ts",
    "src/referrer/referrer.ts",
    "src/referrer-dataset/referrer-dataset.ts",
    "src/referrer-dataset/cli.ts",
  ],
  format: "esm",
  platform: "node",
  // The wildcard export expects dist/<name>/<name>.js.
  fixedExtension: false,
  unbundle: true,
  // Keep stack traces readable.
  minify: false,
  // Source maps can point to the packaged src/ files.
  sourcemap: true,
  outputOptions: { sourcemapExcludeSources: true },
  dts: { sourcemap: true },
  publint: { level: "error", strict: true },
  attw: { level: "error", profile: "esm-only" },
})
