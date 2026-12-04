---
"@underpin/email": minor
---

The Chute client gains `subscribe`, which signs a reader up to topics from a signup form. It resolves `pending_confirmation`, `subscribed`, `already_subscribed` or `suppressed`, passes `doubleOptIn: false` through to skip the confirmation email, and throws a `ChuteAddressRejectedError` with the address's `reason` when Chute refuses it.
