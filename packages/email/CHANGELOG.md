# @underpin/email

## 0.19.0

### Minor Changes

- Breaking: the Chute transport posts each email to `POST /v1/workspaces/{workspace}/emails/send` instead of `POST /v1/workspaces/{workspace}/emails`, the path Chute renamed its send route to. This version needs a Chute deploy that serves `POST /emails/send`. Against an older Chute every send fails, so upgrade Chute first. The Chute client's contact paths do not change. ([9cb0477](https://github.com/underpinhq/underpin/commit/9cb047735faf59849348924382927f610aced184))

## 0.18.0

### Minor Changes

- Add `upsertContact` to the Chute client. It creates or updates a contact by email through Chute's `PUT /v1/workspaces/{workspace}/contacts`, merges its properties and resolves `{ contact, created }`. It records no consent and never changes the contact's status, so use it for contacts who did not sign up, such as buyers tagged with their plan. A refused address throws `ChuteAddressRejectedError`, as `subscribe` does. ([bc26a17](https://github.com/underpinhq/underpin/commit/bc26a17c4c0d97b79789ee1e782f87c9805cebae))
- Add `scheduledAt` to the email message. The Chute transport sends it to Chute, which holds the email until that time, so a follow-up can go out a week after a purchase. The SES and Mailpit transports cannot hold an email: they refuse one with `scheduledAt` with the `invalid-message` code instead of sending it early. A Chute server without scheduling refuses the field too, so deploy Chute first. ([616eef3](https://github.com/underpinhq/underpin/commit/616eef3a4ba4f9b02a018e51b999a353f27fae36))

## 0.17.2

### Patch Changes

- Clarify when a delivery key can be reused and why Chute can accept an email without sending it. Sending behavior is unchanged. ([7302a44](https://github.com/underpinhq/underpin/commit/7302a44f8eefe654cb112eb190ea53902e4b8d8c))

## 0.17.1

### Patch Changes

- `@underpin/email/react` imports `render` from `@react-email/render` instead of the `react-email` root, which also loads its components and CLI. Importing `@underpin/email/react` now takes about 18 ms instead of 190 ms, which every test file that loads it pays under `bun test --isolate` or `--parallel`. `@react-email/render` is now a dependency, so nothing changes in your install. ([705265b](https://github.com/underpinhq/underpin/commit/705265b0fb568a453d1f7138d65d3f1d1dca2617))

## 0.17.0

### Minor Changes

- Remove the SES feedback consumer. Apps that send through Chute get bounces and complaints recorded by Chute, so nothing polls an SQS queue any more. ([feedaf3](https://github.com/underpinhq/underpin/commit/feedaf31d8f2de20bb218072ec35ec4874484b2a))

  Removed:

  - `createSesFeedbackConsumer` and its types: `SesFeedbackConsumer`, `SesFeedbackConsumerOptions`, `SesFeedbackEvent`, `SesBounceEvent`, `SesBounceType`, `SesComplaintEvent`, `SesFeedbackLogger`, `SesFeedbackPollResult`, `UndeliverableEmail` and `UndeliverableKind`.
  - `EmailDeliveryFeedbackStore` and the optional `EmailDeliveryStore.findByProviderMessageId`. `createPrismaEmailDeliveryStore` returns an `EmailDeliveryStore`, and a hand-written `PrismaEmailDeliveryDelegate` no longer needs `findFirst`.
  - The `bounceType`, `bouncedAt` and `complainedAt` fields of `EmailDeliveryRecord` and `EmailDeliveryUpdate`. The columns can stay in the table, or a migration can drop them together with the `providerMessageId` index.
  - The `@aws-sdk/client-sqs` dependency.

  An app that still runs the consumer drops its `ses-feedback` pg-boss job and the `SES_FEEDBACK_QUEUE_URL` variable.

## 0.16.0

### Minor Changes

- Add `deleteContact(email)` to the Chute client. It deletes the reader's contact with its consent and topic choices. Use it when a user deletes their account. It resolves `false` when Chute has no contact for the address. ([83866a8](https://github.com/underpinhq/underpin/commit/83866a851a29ed4714f74c3e8db66e5063eeba2b))

## 0.15.0

### Minor Changes

- Add `isAccepted`, which returns `true` only when the transport accepted the email and will send it. Unlike `isSent`, it returns `false` for a dry run and for an email Chute takes but skips, such as one to an unsubscribed recipient. Use it where the email must really go out, such as a job that reports how many people it notified. The new `MailerAcceptedResult` type is what it narrows to. ([ebb5dc3](https://github.com/underpinhq/underpin/commit/ebb5dc33c7a2f8f34582aa9f0eb1f349ec5a943b))

## 0.14.0

### Minor Changes

- The Chute client gains `subscribe`, which signs a reader up to topics from a signup form. It resolves `pending_confirmation`, `subscribed`, `already_subscribed` or `suppressed`, passes `doubleOptIn: false` through to skip the confirmation email, and throws a `ChuteAddressRejectedError` with the address's `reason` when Chute refuses it. An IP address that is not one valid address, an invalid page URL and a blank name are left out, and a long user agent or name is cut to Chute's limit. ([eefa5ec](https://github.com/underpinhq/underpin/commit/eefa5ecb661107de75904cc7de1c395f0c6b4f1c))

## 0.13.0

### Minor Changes

- The Chute transport now reads Chute's `422` for a refused recipient. The send resolves `rejected` with the new code `address-rejected`, a `rejectReason` (`invalid_format`, `no_mail_host`, `disposable`, `blocked` or `unknown`) and the `messageId` of the failed message Chute stored. `isRetryable` never retries it, and the mailer logs the reason and the message id. Before, a `422` resolved `ses-rejected` with a message that blamed the API key. ([e237508](https://github.com/underpinhq/underpin/commit/e2375081393fd6bbf97e55604f298e5137ba8ddc))

## 0.12.0

### Minor Changes

- Add the `@underpin/email/chute` entry point with a client for a reader's topic choices in Chute. `createChute` takes the URL, key and workspace once and returns the transport plus `getPreferences`, `setPreference` and `getPreferencesUrl`. `createChuteClient` gives the client alone. A failed call throws a `ChuteError`, and a call for a reader who must subscribe again from the preferences page throws a `ChuteResubscribeError`. `createChuteTransport` is exported from both entry points, and the transport now frees the connection after a refusal. ([40e7008](https://github.com/underpinhq/underpin/commit/40e70086fdd7428bd2914f6d87272577982b8a4a))

## 0.11.0

### Minor Changes

- An email can name its subscription topic in `topic`. The Chute transport sends it, so Chute skips the email for a reader who left the topic and adds its own one-click unsubscribe headers. A topic email's `List-Unsubscribe` and `List-Unsubscribe-Post` headers, such as `@underpin/notifications` adds, are left out instead of refusing the email. The SES and Mailpit transports ignore `topic`. The email queue takes `topic` too: `enqueue` and `createJob` store it on the job, `QueuedEmailContent` carries it, and a `send` hook may set it. ([b312f5f](https://github.com/underpinhq/underpin/commit/b312f5f346f5ab6e18d53e3e5ce8b2b2d5b9a7d4))

  An email Chute skips resolves `accepted` with a `skipReason` (`suppressed`, `unsubscribed` or `unknown`, typed as `EmailSkipReason`). `createEmailDelivery` finishes its row as `skipped` with that reason and keeps its `providerMessageId`, so `isDelivered` returns `false` and the job queue does not run `onSent` for an email that never went out.

## 0.10.0

### Minor Changes

- Add `createChuteTransport`, a transport that sends through a Chute workspace (a self-hosted email service) instead of calling SES directly, and an optional `dedupeKey` on every email. ([12b6f00](https://github.com/underpinhq/underpin/commit/12b6f002463aa033ba7c3b72500b5d66cdfb9987))

  The transport posts each email to `POST /v1/workspaces/{workspace}/emails` with a workspace API key and maps Chute's answers to the usual results, so the mailer's `send` and `trySend` work unchanged. A timeout, a network error, a `429` or a `5xx` is retried 3 times over about 10 seconds with one dedupe key, so those retries never store a second copy. A `401`, `403` or `404` resolves `rejected` with `ses-rejected` and a `chute-<status>` provider code, which `isRetryable` does not retry. Chute takes one To recipient, at most one reply-to and no Cc, Bcc or custom headers: any other email resolves `rejected` with `invalid-message` before a request is made.

  `dedupeKey` names one email for a transport that stores it. Pass the same key to every send of one email, from `sendWithRetry` or a job queue, and Chute stores it once. Without one, the Chute transport makes a key per send, so a send repeated outside the transport can store a second copy. `createEmailDelivery` passes each row's `dedupeKey` to the mailer. The SES and Mailpit transports ignore the field.

## 0.9.0

### Minor Changes

- Drop soft-bounce handling and shrink the public API to what apps use. ([4af5722](https://github.com/underpinhq/underpin/commit/4af5722dd84eec6d09201fa867ad4a5e325dafba))

  The SES feedback consumer no longer counts transient bounces. A `Transient` bounce is still recorded on the delivery row (`bounceType`, `bouncedAt`) and calls no hook. Permanent bounces and complaints work as before. The `(recipient, bounceType, bouncedAt)` index from the README schema is no longer needed, and `providerMessageId` stays indexed.

  Removed:

  - `createSesFeedbackConsumer` options `softBounce` and `now`, and the `"soft-bounce"` member of `UndeliverableKind`. An app that sets or matches them drops that code.
  - `EmailDeliveryStore.countBounces` and the `EmailDeliveryBounceFilter` type. A hand-written `PrismaEmailDeliveryDelegate` no longer needs `count`.
  - `createSesFeedbackHandler`, `parseSesFeedbackEvent` and the `SesFeedbackHandler`, `SesFeedbackHandlerOptions` and `SoftBounceOptions` types. `createSesFeedbackConsumer` still has `handle(event)`.
  - `createMailer` and the `Mailer` type. Use `createReactMailer` from `@underpin/email/react`, which takes the same options and passes `html` and `text` messages through unchanged.
  - `formatAddress` from `@underpin/email`, and `assertEmailTemplate` from `@underpin/email/react`. `composeEmail` and the queue still check each template's `emailType`.
  - From `@underpin/email/pg-boss`: `getEmailDedupeKey`, `getEmailRetryOptions` and `getEmailRetryWindow`, the `readPayload` option and the `EmailPayloadReader` type, and `getTemplate` on the queue and the client. `retryOptions` and `retryWindow` stay on both. Import a template directly where code looked it up by `emailType`.

## 0.8.1

### Patch Changes

- The feedback consumer calls `onUndeliverable` with `soft-bounce` on every transient bounce at or past the threshold, not only on the one that reaches it. An app that clears a soft-bounce flag (for example after the user says the inbox works again) now flags the address again on its next bounce, instead of waiting for the 14-day window to empty. The hook already runs at least once per event, so it must be idempotent, and a flag guard such as `emailUndeliverableAt: null` keeps the extra calls harmless. ([3ebdd84](https://github.com/underpinhq/underpin/commit/3ebdd849f2fa3feef14e2c637b682ba08c75b267))

## 0.8.0

### Minor Changes

- Add a bounce and complaint feedback loop. `createSesFeedbackConsumer({ queueUrl, store, onUndeliverable, softBounce })` polls an SQS queue of SES events from a schedule, records each bounce or complaint on the delivery row found by `providerMessageId`, and calls `onUndeliverable({ email, kind, reason, messageId })` for a permanent bounce, a complaint, or the third transient bounce for one address within 14 days, once per streak. The hook runs at least once per event, so keep it idempotent: a failed hook leaves the message for redelivery, a redelivered message whose row already holds the event calls no hook, and a message that does not parse is logged and deleted. `parseSesFeedbackEvent` reads one event on its own, and `createSesFeedbackHandler` handles events that arrive another way. `@aws-sdk/client-sqs` is now a dependency. ([0def545](https://github.com/underpinhq/underpin/commit/0def5454eaab73ea77548376df1ee7a72e7f96ae))

  The delivery table gains three optional columns, `bounceType`, `bouncedAt` and `complainedAt`, and `EmailDeliveryStore` gains two optional methods, `findByProviderMessageId` and `countBounces`, so existing custom stores still compile. The Prisma store implements both through the model's `findFirst` and `count`: a hand-written `PrismaEmailDeliveryDelegate` needs those two methods too. Add the columns and indexes from the README before using the consumer.

## 0.7.1

### Patch Changes

- `EmailRetryError` now carries what the send threw. A notification channel that throws used to surface only as `channel-error`. The error now holds the original error as `cause` and adds its message, for example `The ad-reminder email will be retried: channel-error (SES timed out).`, so an error reporter shows the real failure. ([dbff198](https://github.com/underpinhq/underpin/commit/dbff1984ddcfdfdd1e5878858cc01080465d956b))

## 0.7.0

### Minor Changes

- Move more of the queue wiring into `@underpin/email/pg-boss`: ([6f23b69](https://github.com/underpinhq/underpin/commit/6f23b69d0685c0bcbc03d4be5da917b512b9c605))

  - **Default logging.** The queue logs a refusal (`Email refused, not retrying`), exhausted retries (`Email retries exhausted`) and a retry that carries a cause (`Email send threw, retrying`) with `queue`, `type`, `code` and `err`. When you upgrade, drop the logging from your `onFailed` and `onRetry` hooks, or each failure is logged twice. Pass `logOutcomes: false` to keep your own logging until then.
  - **`createEmailQueueClient`** builds and enqueues jobs without a delivery, for a process that queues email but runs no worker.
  - **`formatDedupeKey`** builds the key from an `occasion` in an app's own format. The default key is unchanged.
  - **`getTemplate(type)`** on the client and the queue, and a **`readPayload`** option that upgrades an older job's data before the queue checks it.
  - **`queue`** passes pg-boss queue settings such as `heartbeatSeconds` to `createQueue` and `updateQueue`. The retry options still win, and a `retentionSeconds` no longer than the longest retry window throws a `RangeError`.
  - **`wrapRun`** wraps each run `work` starts, with the job's ID, type, attempt and whether it is the last, so an app can trace it and report a throw.
  - **`HtmlEmail`, `TextEmail` and `EmailEnvelope`** are exported, so a `createNotifications` result can be exported without an annotation (TS4023).

  `MailerLogger` and `EmailQueueLogger` now type their details as `Record<string, unknown>`, so a logger that takes the message first and a record of details fits without an adapter. Every logger that fit before still fits. One log changed: a throw from `onFailed` is logged under `err` instead of `error`, the key pino serializes. An adapter that read `details.error` reads `details.err` now. The details are log output, not an API, so this ships in a minor.

## 0.6.0

### Minor Changes

- Add the wiring an app used to write by hand around the delivery table: ([be66aaf](https://github.com/underpinhq/underpin/commit/be66aaf831d827e5ca55c24075d483f47193b23b))

  - `@underpin/email/prisma`: `createPrismaEmailDeliveryStore(db.emailDelivery)` implements `EmailDeliveryStore` over a Prisma model, with the compare-and-set writes the README recipe had. `@prisma/client` is an optional peer and is never imported.
  - `@underpin/email/pg-boss`: `createEmailQueue` sends every queued email through one pg-boss queue. It keeps a template registry by `emailType`, stores the props as JSON and renders them in the job, builds dedupe keys from the template, the occasion and the address, derives retry options whose window exceeds `staleAfterMs`, throws only for a retryable outcome, and runs `onSent` only for a delivered email. Its worker fetches one job at a time, and `onFailed` also runs when the last retry fails. `pg-boss` 12 is an optional peer.
  - `sendWithRetry(mailer, message)` sends an auth email now and tries again after 500 ms and 1.5 s while the failure is retryable.
  - `isDelivered(outcome)` tells whether an email went out, in this send or an earlier one with the same key.
  - `EmailTemplate<Props>` and `composeEmail` in `@underpin/email/react` type a React Email template with a static `emailType` and an optional `subject`.

  Nothing changes for an app on 0.5.

## 0.5.0

### Minor Changes

- Add `createEmailDelivery`, which sends each email at most once per `dedupeKey` and records it in a table the app owns, through an `EmailDeliveryStore` the app implements. `send` resolves `sent`, `skipped`, `duplicate`, `failed` or `retry`. On `retry`, throw from the job so a queue such as pg-boss runs it again, and the next run claims the same row. Keep the queue's total retry window longer than `staleAfterMs` (10 minutes by default). A permanent failure marks the row `failed`, and a later `send` with the same key tries it again. `skip` records an email with a reason such as `preference-disabled`. `prune` deletes `sent`, `skipped` and `failed` rows older than 30 days, and never `pending` or `sending` ones. The README has the Prisma model and store, and the two cases where a retry can still deliver a duplicate. ([5bc6800](https://github.com/underpinhq/underpin/commit/5bc6800e562dff45df709c20c8257f2ac6fc0411))

  Add `createMailpitTransport({ url })`, which sends through Mailpit's HTTP send API for local development. Headers pass through, and tags go into the `X-SES-MESSAGE-TAGS` header.

  `createReactMailer` and `renderEmail` take `render` options: `wrap` wraps every template, such as in a context provider, and `plainText` passes options such as custom `selectors` to `html-to-text`.

  `isRetryable` now returns `true` for `credentials-unavailable`, `region-unavailable`, and SES refusals with the `SendingPausedException` or `AccountSuspendedException` provider code. A fix to the configuration or the AWS account lets the same email go out, so a queue should keep it. A job that relied on these failing for good now retries them.

  Fix `trySend` throwing a `TypeError` when an address object has no `email`, such as a sender built from a missing environment variable. `trySend` and `createSesTransport().send` now resolve a `rejected` result with the `invalid-message` code, and `send` throws an `EmailSendError`.

## 0.4.0

### Minor Changes

- Add `@underpin/email/react` with `createReactMailer`, which takes a `react` element in place of `html` and `text` and renders both parts with `react-email`, and `renderEmail`, which returns the `{ html, text }` pair. `react` and `react-email` 6 or later are optional peer dependencies, so the main entry stays free of React. A render failure throws an `EmailSendError` with the `invalid-message` code from `send` and resolves a `rejected` result from `trySend`. ([d9902b9](https://github.com/underpinhq/underpin/commit/d9902b95ea5b2dc0efa430a863e1e7e9af031f27))

  Every address field (`from`, `to`, `cc`, `bcc`, `replyTo`) now also accepts `{ email, name? }` objects, alone or in arrays. Names with commas or quotes are quoted, and non-ASCII names such as `Łukasz` are encoded with RFC 2047 encoded words, as SES requires. The mailer formats these objects before it calls the transport, so a custom `EmailTransport` still receives `EmailMessage` with string addresses. The new `EmailMessageInput` type describes a message with named addresses, and `formatAddress` and the `Address`, `Addresses` and `NamedAddress` types are exported.

  Add `isRetryable`, which takes a send result or an `EmailSendError` and returns `true` for `throttled` and the `ambiguous` codes (`send-unconfirmed`, `missing-message-id`). A retry after an ambiguous result can deliver a duplicate. Existing calls keep working unchanged.

## 0.3.0

### Minor Changes

- Breaking: `mailer.send` now throws an `EmailSendError` when SES rejects the email or its acceptance is uncertain, and resolves only for an accepted send or a dry run. Drop the `isSent` check after `send`, and catch the error where the request should fail with your own message. The error carries `status`, `code`, `message`, `httpStatusCode`, `providerCode` and the failed `result` (typed `MailerFailedResult`), and never includes recipients or bodies. The new `mailer.trySend` keeps the old behaviour and resolves every result, for callers that must not throw, such as notification batches. `isSent` stays and now narrows the result type. The error details type is renamed from `EmailSendError` to `EmailErrorDetails`. ([bd2b217](https://github.com/underpinhq/underpin/commit/bd2b217dd3f21e6adfb5f08d7c2a7a83a2a4f67a))

  `createSesTransport` options are now optional, so `createSesTransport()` works. Without `region`, the AWS SDK reads it from `AWS_REGION` or the shared AWS config, and a send with no region is rejected with the new `region-unavailable` code before any request. Without `configurationSet`, SES applies the sending identity's default configuration set.

## 0.2.0

### Minor Changes

- Add `createMailer`, which applies a default sender and reply-to address, logs instead of sending in a dry run, and logs only safe error fields when a send fails. Add `isSent` to check whether a send was accepted or skipped in a dry run. ([46ef291](https://github.com/underpinhq/underpin/commit/46ef291907f856017db02fc8ec43b40b1f2d7817))
- Add a server-side Amazon SES transport for rendered email. Send HTML, plain text, or both, and check whether Amazon SES accepted the message, rejected it, or left the outcome uncertain. ([d0dacaf](https://github.com/underpinhq/underpin/commit/d0dacaf292c1bcef2f56f62f852070b7eb33198b))
