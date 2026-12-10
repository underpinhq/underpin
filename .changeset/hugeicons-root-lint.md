---
"@underpin/config": minor
---

The oxlint presets now load an `underpin` plugin with one rule, `underpin/no-hugeicons-root`. It reports an import from the root of `@hugeicons/core-free-icons`, which re-exports about 12,000 glyph modules that a dev server cannot tree-shake. Import each glyph from its own module instead, as `@hugeicons/core-free-icons/Add01Icon`. To keep root imports for now, set `"underpin/no-hugeicons-root": "off"` in your `oxlint.config.ts`.
