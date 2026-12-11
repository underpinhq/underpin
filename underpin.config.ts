import { defineConfig } from "@underpin/checks"

const TESTS = ["**/*.test.ts", "**/*.test.tsx"]

// The repository checks `bun run lint:checks` runs.
export default defineConfig({
  checks: {
    // A comment says why the code is as it is, so it names no issue or pull request.
    comments: { prefixes: ["HS", "UND"], paths: ["packages/ui"] },
    // Every figure and date goes through the formatters in `lib/intl.ts`.
    intl: {
      paths: ["packages/ui/src", "packages/ui/.storybook"],
      exclude: ["packages/ui/src/lib/intl.ts", ...TESTS],
      // A country or currency name is a label, not a figure, so it needs no shared formatter.
      allow: [String.raw`Intl\.DisplayNames\(`],
    },
    // Every colour comes from the design tokens in `tokens.css`.
    colors: {
      paths: ["packages/ui/src", "packages/ui/.storybook"],
      exclude: [
        "packages/ui/src/tokens.css",
        "packages/ui/src/tokens.ts",
        "packages/ui/src/tokens.json",
        // The images stories show are pictures, drawn in their own colours, not in the theme's.
        "packages/ui/.storybook/media/**",
        ...TESTS,
      ],
    },
    // A product's dashboard loads nothing from a third-party host, so no third party sees a
    // viewer's IP.
    hosts: {
      paths: ["packages/ui/src"],
      exclude: ["**/*-OFL.txt", ...TESTS],
      // The `.test` top-level domain is reserved and never resolves, so a URL on it is data that
      // loads nothing.
      allow: [String.raw`https://[a-z0-9.-]+\.test/`],
    },
    names: { projects: ["packages/ui/tsconfig.json"] },
  },
})
