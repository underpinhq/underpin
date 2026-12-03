---
"@underpin/email": minor
---

Add the `@underpin/email/chute` entry point with a client for a reader's topic choices in Chute. `createChute` takes the URL, key and workspace once and returns the transport plus `getPreferences`, `setPreference` and `getPreferencesUrl`. `createChuteClient` gives the client alone. A failed call throws a `ChuteError`, and a call for a reader who must subscribe again from the preferences page throws a `ChuteResubscribeError`. `createChuteTransport` is exported from both entry points, and the transport now frees the connection after a refusal.
