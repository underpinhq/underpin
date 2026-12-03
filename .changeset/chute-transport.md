---
"@underpin/email": minor
---

Add `createChuteTransport`, a transport that sends through a Chute workspace (a self-hosted email service) instead of calling SES directly, and an optional `dedupeKey` on every email.

The transport posts each email to `POST /v1/workspaces/{workspace}/emails` with a workspace API key and maps Chute's answers to the usual results, so the mailer's `send` and `trySend` work unchanged. A timeout, a network error, a `429` or a `5xx` is retried 3 times over about 10 seconds with one dedupe key, so those retries never store a second copy. A `401`, `403` or `404` resolves `rejected` with `ses-rejected` and a `chute-<status>` provider code, which `isRetryable` does not retry. Chute takes one To recipient, at most one reply-to and no Cc, Bcc or custom headers: any other email resolves `rejected` with `invalid-message` before a request is made.

`dedupeKey` names one email for a transport that stores it. Pass the same key to every send of one email, from `sendWithRetry` or a job queue, and Chute stores it once. Without one, the Chute transport makes a key per send, so a send repeated outside the transport can store a second copy. `createEmailDelivery` passes each row's `dedupeKey` to the mailer. The SES and Mailpit transports ignore the field.
