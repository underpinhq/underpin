---
"@underpin/email": minor
---

Add `createEmailDelivery`, which sends each email at most once per `dedupeKey` and records it in a table the app owns, through an `EmailDeliveryStore` the app implements. `send` resolves `sent`, `skipped`, `duplicate`, `failed` or `retry`. On `retry`, throw from the job so a queue such as pg-boss runs it again, and the next run claims the same row. A permanent failure marks the row `failed`, `skip` records an email with a reason such as `preference-disabled`, and `prune` deletes rows older than 30 days. The README has the Prisma model and store, and the two cases where a retry can still deliver a duplicate.

Add `createMailpitTransport({ url })`, which sends through Mailpit's HTTP send API for local development. Headers pass through, and tags go into the `X-SES-MESSAGE-TAGS` header.

`createReactMailer` and `renderEmail` take `render` options: `wrap` wraps every template, such as in a context provider, and `plainText` passes options such as custom `selectors` to `html-to-text`. Existing calls keep working unchanged.

Fix `trySend` throwing a `TypeError` when an address object has no `email`, such as a sender built from a missing environment variable. `trySend` and `createSesTransport().send` now resolve a `rejected` result with the `invalid-message` code, and `send` throws an `EmailSendError`.
