---
"@underpin/config": minor
---

`defineKnipConfig` adds `underpin.config.ts` to the root workspace's entry files when the project root holds it. Knip no longer reports the file, or the packages it imports, as unused, so you can delete the `".": { entry: ["underpin.config.ts"] }` line from your Knip config. A new `cwd` option sets the project root when Knip runs from another directory.
