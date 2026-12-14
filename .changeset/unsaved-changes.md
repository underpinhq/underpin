---
"@underpin/ui": minor
---

`UnsavedChangesProvider` from `@underpin/ui/unsaved-changes` asks before leaving a page with unsaved edits in TanStack Router. Register each form with `useUnsavedChanges({ when, onDiscard })` and use the function from `useGuardedAction()` for actions such as signing out. Changes to the search string or hash alone skip the prompt.
