---
"@underpin/email": minor
---

An email can name its subscription topic in `topic`. The Chute transport sends it, so Chute skips the email for a reader who left the topic and adds its own one-click unsubscribe headers. A topic email's `List-Unsubscribe` and `List-Unsubscribe-Post` headers, such as `@underpin/notifications` adds, are left out instead of refusing the email. The SES and Mailpit transports ignore `topic`. The email queue takes `topic` too: `enqueue` and `createJob` store it on the job, `QueuedEmailContent` carries it, and a `send` hook may set it.

An email Chute skips resolves `accepted` with a `skipReason` (`suppressed`, `unsubscribed` or `unknown`, typed as `EmailSkipReason`). `createEmailDelivery` finishes its row as `skipped` with that reason and keeps its `providerMessageId`, so `isDelivered` returns `false` and the job queue does not run `onSent` for an email that never went out.
