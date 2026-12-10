import { defineConfig } from "oxfmt"
import baseConfig from "./packages/config/configs/oxfmt.ts"

export default defineConfig({
  ...baseConfig,
  ignorePatterns: [
    "*.md",
    // Written by `packages/analytics-react/scripts/generate.ts`.
    "packages/analytics-react/src/generated/**",
  ],
})
