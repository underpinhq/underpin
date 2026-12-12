---
"@underpin/ui": minor
---

`useClipboard` from `@underpin/ui/clipboard` lets a custom control copy text and show the result. The hook returns `copy` and `status` and accepts `onCopy` and `onCopyError`. The status resets after `timeout` milliseconds (default 2000).

`CopyButton` and `CopyInput` now show feedback and run callbacks only for the latest copy attempt. An earlier failure can no longer select the field after a successful retry.
