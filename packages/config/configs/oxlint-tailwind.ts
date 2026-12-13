import { defineConfig } from "oxlint"

// For Tailwind v4, install `eslint-plugin-better-tailwindcss` in your project.
// Add this preset alongside yours and point the plugin at your CSS entry file.
//   extends: [tanstackConfig, tailwindConfig],
//   settings: { "better-tailwindcss": { entryPoint: "src/styles.css" } },
export default defineConfig({
  jsPlugins: ["eslint-plugin-better-tailwindcss"],
  rules: {
    "better-tailwindcss/enforce-canonical-classes": "warn",
    "better-tailwindcss/no-unnecessary-whitespace": "warn",
  },
})
