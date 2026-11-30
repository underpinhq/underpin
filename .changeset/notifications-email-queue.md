---
"@underpin/notifications": minor
---

Add `@underpin/notifications/pg-boss`. `createEmailQueueNotifications(notifications, { templates, content, preferencesUrl })` returns the `send` hook for `createEmailQueue` from `@underpin/email/pg-boss`: a job of a listed template sends through `notify`, with the job's `userId` and `to` as the recipient. It replaces the hand-written recipe from the README.

`notify` takes a `preferencesUrl` per call, as a URL or a function of the target that may return `undefined` for no link. It replaces `unsubscribe.preferencesUrl` in that call's links, so the footer link can depend on the workspace or the reader. A call's page never carries the unsubscribe token, which stays on the unsubscribe link. A path resolves against `unsubscribe.url`, and a URL that does not parse leaves the link out instead of failing the send. `NotificationOutcome` now carries the channel's `delivery`, so the email channel's outcome fits `EmailSendOutcome` without a cast.
