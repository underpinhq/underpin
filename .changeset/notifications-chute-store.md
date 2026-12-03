---
"@underpin/notifications": minor
---

Add `createChutePreferenceStore`, which keeps the preferences in a Chute workspace, with each category as a topic of the same key. It takes the client from `@underpin/email/chute` and a `getEmail` that gives the reader's address for a user ID. `createEmailChannel` takes a new `topics` option, which names each unsubscribable category's email with a topic of the same key. The email channel now adds no `List-Unsubscribe` headers to a message with a `topic`, since Chute adds its own.

The `@underpin/email` peer range is now `>=0.11.0`, the first version whose Chute transport sends `topic`.
