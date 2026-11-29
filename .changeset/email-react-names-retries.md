---
"@underpin/email": minor
---

Add `@underpin/email/react` with `createReactMailer`, which takes a `react` element in place of `html` and `text` and renders both parts with `react-email`, and `renderEmail`, which returns the `{ html, text }` pair. `react` and `react-email` 6 or later are optional peer dependencies, so the main entry stays free of React. A render failure throws an `EmailSendError` with the `invalid-message` code from `send` and resolves a `rejected` result from `trySend`.

Every address field (`from`, `to`, `cc`, `bcc`, `replyTo`) now also accepts `{ email, name? }` objects, alone or in arrays. Names with commas or quotes are quoted, and non-ASCII names such as `Łukasz` are encoded with RFC 2047 encoded words, as SES requires. The mailer formats these objects before it calls the transport, so a custom `EmailTransport` still receives `EmailMessage` with string addresses. The new `EmailMessageInput` type describes a message with named addresses, and `formatAddress` and the `Address`, `Addresses` and `NamedAddress` types are exported.

Add `isRetryable`, which takes a send result or an `EmailSendError` and returns `true` for `throttled` and the `ambiguous` codes (`send-unconfirmed`, `missing-message-id`). A retry after an ambiguous result can deliver a duplicate. Existing calls keep working unchanged.
