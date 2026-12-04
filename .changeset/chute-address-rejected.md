---
"@underpin/email": minor
---

The Chute transport now reads Chute's `422` for a refused recipient. The send resolves `rejected` with the new code `address-rejected`, a `rejectReason` (`invalid_format`, `no_mail_host`, `disposable`, `blocked` or `unknown`) and the `messageId` of the failed message Chute stored. `isRetryable` never retries it, and the mailer logs the reason and the message id. Before, a `422` resolved `ses-rejected` with a message that blamed the API key.
