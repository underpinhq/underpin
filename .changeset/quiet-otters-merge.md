---
"@underpin/ui": minor
---

Breaking: `variants` drops `twMergeConfig` and `debug` and skips custom `twMerge` callbacks for a single class. If you rely on any of these behaviours, use `createTV({ twMergeConfig: MERGE_CONFIG })` with `createTV` from `tailwind-variants/config` and `MERGE_CONFIG` from `@underpin/ui/variants`. Apps that use both `cn` and `variants` now download one class merger, and bundlers can skip unused helpers.
