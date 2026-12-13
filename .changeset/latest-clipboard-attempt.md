---
"@underpin/ui": minor
---

`useClipboard` from `@underpin/ui/clipboard` returns `copy` and `status` for custom controls. Pass `onCopy` and `onCopyError` to handle the result, or set `timeout` to change how long it stays visible (default 2000 milliseconds).

`CopyButton` and `CopyInput` now limit feedback and callbacks to the latest copy attempt, including the fallback that selects text for manual copying in `CopyInput`.
