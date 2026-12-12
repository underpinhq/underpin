import { defineConfig } from "oxlint"
import baseConfig from "./oxlint-base.ts"

export default defineConfig({
  extends: [baseConfig],

  // Repeat the globs because `extends` skips `ignorePatterns`.
  ignorePatterns: ["**/*.gen.ts", "**/.generated/**"],

  plugins: ["nextjs"],
  rules: {
    "nextjs/no-img-element": "off",
    "nextjs/no-html-link-for-pages": "off",
  },

  overrides: [
    {
      // Next.js expects default exports for pages and layouts.
      files: [
        "**/app/**/{page,layout,loading,error,global-error,not-found,template,default,route,sitemap,robots,manifest,opengraph-image,twitter-image,icon,apple-icon}.{ts,tsx,js,jsx}",
        "**/pages/**/*.{ts,tsx,js,jsx}",
        "**/middleware.{ts,js}",
        "**/instrumentation.{ts,js}",
        "**/proxy.{ts,tsx}",
      ],
      rules: {
        "import/no-default-export": "off",
        "func-style": "off",
      },
    },
  ],
})
