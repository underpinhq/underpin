---
"@underpin/chute": minor
---

Add `@underpin/chute`, a client for a reader's notification choices in Chute. `createChuteClient` takes the API base URL, a key with the `contacts` scope and the workspace, and returns `getPreferences`, `setPreference` and `getPreferencesUrl`. A failed call throws a `ChuteError`, and a call for a reader who must subscribe again from the preferences page throws a `ChuteResubscribeError`.
