---
"@underpin/ui": minor
---

`UnsavedChangesProvider` from `@underpin/ui/unsaved-changes` asks before leaving a page in TanStack Router, except when only the search string or hash changes. Register each form with `useUnsavedChanges({ when, onDiscard })`. The function from `useGuardedAction()` accepts an optional `onError` handler and logs failures to the console by default.
