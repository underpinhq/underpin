---
"@underpin/email": minor
---

Remove the SES feedback consumer. Apps that send through Chute get bounces and complaints recorded by Chute, so nothing polls an SQS queue any more.

Removed:

- `createSesFeedbackConsumer` and its types: `SesFeedbackConsumer`, `SesFeedbackConsumerOptions`, `SesFeedbackEvent`, `SesBounceEvent`, `SesBounceType`, `SesComplaintEvent`, `SesFeedbackLogger`, `SesFeedbackPollResult`, `UndeliverableEmail` and `UndeliverableKind`.
- `EmailDeliveryFeedbackStore` and the optional `EmailDeliveryStore.findByProviderMessageId`. `createPrismaEmailDeliveryStore` returns an `EmailDeliveryStore`, and a hand-written `PrismaEmailDeliveryDelegate` no longer needs `findFirst`.
- The `bounceType`, `bouncedAt` and `complainedAt` fields of `EmailDeliveryRecord` and `EmailDeliveryUpdate`. The columns can stay in the table, or a migration can drop them together with the `providerMessageId` index.
- The `@aws-sdk/client-sqs` dependency.

An app that still runs the consumer drops its `ses-feedback` pg-boss job and the `SES_FEEDBACK_QUEUE_URL` variable.
