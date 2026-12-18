import { defineConfig } from "oxlint"
import baseConfig from "./packages/config/configs/oxlint-base.ts"

// `@underpin/ui` publishes on its own, so it imports no product package, not even itself by
// name, and no `~` alias, which only an app resolves.
const UI_STANDALONE = {
  group: ["@highseat/**", "@underpin/ui", "@underpin/ui/**", "~/**"],
  message: "@underpin/ui imports its own modules with a relative path",
}

// A component imports from its own tier and the tiers below it: primitives, then composites,
// then patterns (`packages/ui/AGENTS.md`). A type import is erased, so it may reach any tier.
function tierAbove(tier: string, folders: string[]) {
  return {
    group: folders.map(folder => `../${folder}/*`),
    allowTypeImports: true,
    message: `A ${tier} imports only from its own tier and the tiers below it`,
  }
}

// A media query goes through `lib/media.ts`, which shares one listener per query.
const MATCH_MEDIA = "Read a media query through lib/media.ts"

export default defineConfig({
  extends: [baseConfig],
  // The config sources are the config package's deliverables: they export defaults, which the
  // shared rules forbid in app code.
  ignorePatterns: [
    "packages/config/configs/**",
    "**/dist/**",
    // Written by `packages/analytics-react/scripts/generate.ts`.
    "packages/analytics-react/src/generated/**",
  ],
  rules: {
    // Published declarations come from tsc or tsdown, which keep a `~/*` alias as written,
    // so packages import relatively.
    "no-restricted-imports": "off",
  },
  overrides: [
    {
      // The `typescript/` rules that read types run only under `--type-aware`, which
      // `lint:check` passes for this folder alone: a Promise interpolated into a template
      // string then fails lint instead of printing "[object Promise]".
      files: ["packages/ui/**"],
      plugins: ["unicorn", "node"],
      jsPlugins: ["./packages/ui/scripts/lint-plugin.ts"],
      rules: {
        "typescript/restrict-template-expressions": "error",
        // A fire-and-forget promise is written `void promise`, so a dropped `await` shows up.
        "typescript/no-floating-promises": "error",
        "typescript/await-thenable": "error",
        "typescript/no-redundant-type-constituents": "error",
        // A `<button>` without a `type` submits the form it sits in.
        "react/button-has-type": "error",
        // A cycle makes import order decide which module sees the other half-initialised.
        "import/no-cycle": "error",
        "node/no-process-env": "error",
        // `||` only where an empty string or zero must fall back too, with a comment and a disable.
        "typescript/prefer-nullish-coalescing": "error",
        // A missing value is narrowed or thrown on with a message, never asserted away.
        "typescript/no-non-null-assertion": "error",
        // A function typed `| undefined` ends in a bare `return`. An explicit `undefined`
        // argument stays allowed: `mutate(undefined)` says what it passes.
        "unicorn/no-useless-undefined": [
          "error",
          { checkArguments: false, checkArrowFunctionBody: false },
        ],
        // Names are full words; a one-letter name only in a single-expression callback.
        "underpin-ui/one-letter-name": "error",
        "id-denylist": [
          "error",
          "err",
          "res",
          "req",
          "ctx",
          "opts",
          "prev",
          "inv",
          "col",
          "idx",
          "evt",
          "cb",
        ],
        "no-restricted-globals": ["error", { name: "matchMedia", message: MATCH_MEDIA }],
        "no-restricted-properties": [
          "error",
          { object: "window", property: "matchMedia", message: MATCH_MEDIA },
          { object: "globalThis", property: "matchMedia", message: MATCH_MEDIA },
        ],
      },
    },
    {
      // The fixture is a consumer, so it imports the package by name.
      files: ["packages/ui/src/**", "packages/ui/scripts/**"],
      rules: { "no-restricted-imports": ["error", { patterns: [UI_STANDALONE] }] },
    },
    {
      files: ["packages/ui/src/components/primitives/*.tsx"],
      rules: {
        "no-restricted-imports": [
          "error",
          { patterns: [UI_STANDALONE, tierAbove("primitive", ["composites", "patterns"])] },
        ],
      },
    },
    {
      files: ["packages/ui/src/components/composites/*.tsx"],
      rules: {
        "no-restricted-imports": [
          "error",
          { patterns: [UI_STANDALONE, tierAbove("composite", ["patterns"])] },
        ],
      },
    },
    {
      // A story or a test ships nothing, so it composes components from any tier.
      files: ["packages/ui/src/**/*.stories.tsx", "packages/ui/src/**/*.test.{ts,tsx}"],
      rules: { "no-restricted-imports": ["error", { patterns: [UI_STANDALONE] }] },
    },
    {
      // The owners of a media query listener: `lib/media.ts`, and the theme store, which keeps
      // its own listener on the OS colour scheme beside its storage key.
      files: ["packages/ui/src/lib/media.ts", "packages/ui/src/components/composites/theme.tsx"],
      rules: { "no-restricted-globals": "off", "no-restricted-properties": "off" },
    },
    {
      // Next.js reads a page and a layout from the module's default export.
      files: ["packages/ui/fixtures/next-app/**"],
      rules: { "import/no-default-export": "off" },
    },
    {
      // Storybook reads its main and preview config from the module's default export.
      files: ["packages/ui/.storybook/main.ts", "packages/ui/.storybook/preview.tsx"],
      rules: { "import/no-default-export": "off" },
    },
    {
      // oxlint loads a JS plugin through its default export.
      files: ["packages/ui/scripts/lint-plugin.ts"],
      rules: { "import/no-default-export": "off" },
    },
    {
      // A test's `test()` and `describe()` return promises the runner awaits itself.
      files: ["packages/ui/**/*.test.ts", "packages/ui/**/*.test.tsx"],
      rules: { "typescript/no-floating-promises": "off" },
    },
  ],
})
