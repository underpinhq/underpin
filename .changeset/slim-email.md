---
"@underpin/email": minor
---

Drop soft-bounce handling and shrink the public API to what apps use.

The SES feedback consumer no longer counts transient bounces. A `Transient` bounce is still recorded on the delivery row (`bounceType`, `bouncedAt`) and calls no hook. Permanent bounces and complaints work as before. The `(recipient, bounceType, bouncedAt)` index from the README schema is no longer needed, and `providerMessageId` stays indexed.

Removed:

- `createSesFeedbackConsumer` options `softBounce` and `now`, and the `"soft-bounce"` member of `UndeliverableKind`. An app that sets or matches them drops that code.
- `EmailDeliveryStore.countBounces` and the `EmailDeliveryBounceFilter` type. A hand-written `PrismaEmailDeliveryDelegate` no longer needs `count`.
- `createSesFeedbackHandler`, `parseSesFeedbackEvent` and the `SesFeedbackHandler`, `SesFeedbackHandlerOptions` and `SoftBounceOptions` types. `createSesFeedbackConsumer` still has `handle(event)`.
- `createMailer` and the `Mailer` type. Use `createReactMailer` from `@underpin/email/react`, which takes the same options and passes `html` and `text` messages through unchanged.
- `formatAddress` from `@underpin/email`, and `assertEmailTemplate` from `@underpin/email/react`. `composeEmail` and the queue still check each template's `emailType`.
- From `@underpin/email/pg-boss`: `getEmailDedupeKey`, `getEmailRetryOptions` and `getEmailRetryWindow`, the `readPayload` option and the `EmailPayloadReader` type, and `getTemplate` on the queue and the client. `retryOptions` and `retryWindow` stay on both. Import a template directly where code looked it up by `emailType`.
