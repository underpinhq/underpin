import { defineConfig } from "oxlint"
import baseConfig from "./oxlint-base.ts"

export default defineConfig({
  extends: [baseConfig],

  // Repeat the globs because `extends` skips `ignorePatterns`.
  ignorePatterns: ["**/*.gen.ts", "**/.generated/**"],

  overrides: [
    {
      // TanStack Start entry files must default-export the server handler.
      files: ["**/{server,start,ssr}.{ts,tsx}"],
      rules: {
        "import/no-default-export": "off",
      },
    },
  ],
})
