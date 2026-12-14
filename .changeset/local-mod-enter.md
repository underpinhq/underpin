---
"@underpin/ui": minor
---

`onModEnter` from `@underpin/ui/shortcuts` lets a form or popover handle Command+Enter on Mac and Ctrl+Enter elsewhere. Pass `onKeyDown={onModEnter(handleSubmit)}` to run the callback once per press. `ConfirmDialog` now ignores the shortcut during text composition and when a child has already cancelled the event.
