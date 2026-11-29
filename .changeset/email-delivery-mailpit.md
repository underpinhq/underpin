---
"@underpin/email": minor
---

Add `createEmailDelivery`, which sends each email at most once per `dedupeKey` and records it in a table the app owns, through an `EmailDeliveryStore` the app implements. `send` resolves `sent`, `skipped`, `duplicate`, `failed` or `retry`. On `retry`, throw from the job so a queue such as pg-boss runs it again, and the next run claims the same row. Keep the queue's total retry window longer than `staleAfterMs` (10 minutes by default). A permanent failure marks the row `failed`, and a later `send` with the same key tries it again. `skip` records an email with a reason such as `preference-disabled`. `prune` deletes `sent`, `skipped` and `failed` rows older than 30 days, and never `pending` or `sending` ones. The README has the Prisma model and store, and the two cases where a retry can still deliver a duplicate.

Add `createMailpitTransport({ url })`, which sends through Mailpit's HTTP send API for local development. Headers pass through, and tags go into the `X-SES-MESSAGE-TAGS` header.

`createReactMailer` and `renderEmail` take `render` options: `wrap` wraps every template, such as in a context provider, and `plainText` passes options such as custom `selectors` to `html-to-text`.

`isRetryable` now returns `true` for `credentials-unavailable`, `region-unavailable`, and SES refusals with the `SendingPausedException` or `AccountSuspendedException` provider code. A fix to the configuration or the AWS account lets the same email go out, so a queue should keep it. A job that relied on these failing for good now retries them.

Fix `trySend` throwing a `TypeError` when an address object has no `email`, such as a sender built from a missing environment variable. `trySend` and `createSesTransport().send` now resolve a `rejected` result with the `invalid-message` code, and `send` throws an `EmailSendError`.
