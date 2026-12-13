import { defineConfig } from "oxlint"

export default defineConfig({
  plugins: ["react", "typescript", "jsx-a11y", "import", "oxc"],
  ignorePatterns: ["**/*.gen.ts", "**/.generated/**"],

  rules: {
    "typescript/consistent-type-definitions": ["error", "interface"],
    "typescript/array-type": ["error", { default: "array" }],
    "typescript/no-explicit-any": "error",
    "typescript/consistent-type-imports": "error",
    "prefer-template": "error",
    // Allow null checks such as `value == null`.
    eqeqeq: ["error", "smart"],
    // Single-line guards like `if (!raw) return null` can omit braces.
    curly: ["error", "multi-line"],
    "no-empty": ["error", { allowEmptyCatch: true }],
    // Inline callbacks can still use arrows.
    "func-style": ["error", "declaration"],
    "import/no-default-export": "error",
    "import/no-namespace": "error",
    // Use a path alias such as `~/` for local imports.
    "no-restricted-imports": ["error", { patterns: ["./**", "../**"] }],

    "react-hooks/exhaustive-deps": "off",
    "jsx-a11y/anchor-has-content": "off",
    "jsx-a11y/heading-has-content": "off",
  },

  overrides: [
    {
      // Config files require default exports and may need relative sibling imports.
      files: ["*.config.{js,ts,mjs,cjs}", "**/*.config.{js,ts,mjs,cjs}"],
      rules: {
        "import/no-default-export": "off",
        "func-style": "off",
        "no-restricted-imports": "off",
      },
    },
    {
      // React Email templates are rendered via their default export.
      files: ["**/emails/**/*.{ts,tsx}"],
      rules: {
        "import/no-default-export": "off",
      },
    },
  ],
})
