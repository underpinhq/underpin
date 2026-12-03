---
"@underpin/email": minor
---

Add `createChuteTransport`, a transport that sends through a Chute workspace (a self-hosted email service) instead of calling SES directly.

It posts each email to `POST /v1/workspaces/{workspace}/emails` with a workspace API key and maps Chute's answers to the usual results, so the mailer's `send` and `trySend` work unchanged. A timeout, a network error, a `429` or a `5xx` is retried 3 times over about 10 seconds with the same dedupe key, so a retry never stores a second copy. Chute takes one To recipient, at most one reply-to and no Cc, Bcc or custom headers: any other email resolves `rejected` with `invalid-message` before a request is made.
