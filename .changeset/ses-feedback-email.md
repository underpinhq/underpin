---
"@underpin/email": minor
---

Add a bounce and complaint feedback loop. `createSesFeedbackConsumer({ queueUrl, store, onUndeliverable, softBounce })` polls an SQS queue of SES events from a schedule, records each bounce or complaint on the delivery row found by `providerMessageId`, and calls `onUndeliverable({ email, kind, reason, messageId })` for a permanent bounce, a complaint, or the third transient bounce for one address within 14 days, once per streak. The hook runs at least once per event, so keep it idempotent: a failed hook leaves the message for redelivery, a redelivered message whose row already holds the event calls no hook, and a message that does not parse is logged and deleted. `parseSesFeedbackEvent` reads one event on its own, and `createSesFeedbackHandler` handles events that arrive another way. `@aws-sdk/client-sqs` is now a dependency.

The delivery table gains three optional columns, `bounceType`, `bouncedAt` and `complainedAt`, and `EmailDeliveryStore` gains two optional methods, `findByProviderMessageId` and `countBounces`, so existing custom stores still compile. The Prisma store implements both through the model's `findFirst` and `count`: a hand-written `PrismaEmailDeliveryDelegate` needs those two methods too. Add the columns and indexes from the README before using the consumer.
