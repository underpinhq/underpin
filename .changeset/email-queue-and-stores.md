---
"@underpin/email": minor
---

Add the wiring an app used to write by hand around the delivery table:

- `@underpin/email/prisma`: `createPrismaEmailDeliveryStore(db.emailDelivery)` implements `EmailDeliveryStore` over a Prisma model, with the compare-and-set writes the README recipe had. `@prisma/client` is an optional peer and is never imported.
- `@underpin/email/pg-boss`: `createEmailQueue` sends every queued email through one pg-boss queue. It keeps a template registry by `emailType`, stores the props as JSON and renders them in the job, builds dedupe keys from the template, the occasion and the address, derives retry options whose window exceeds `staleAfterMs`, throws only for a retryable outcome, and runs `onSent` only for a delivered email. Its worker fetches one job at a time, and `onFailed` also runs when the last retry fails. `pg-boss` 12 is an optional peer.
- `sendWithRetry(mailer, message)` sends an auth email now and tries again after 500 ms and 1.5 s while the failure is retryable.
- `isDelivered(outcome)` tells whether an email went out, in this send or an earlier one with the same key.
- `EmailTemplate<Props>` and `composeEmail` in `@underpin/email/react` type a React Email template with a static `emailType` and an optional `subject`.

Nothing changes for an app on 0.5.
