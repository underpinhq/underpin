---
"@underpin/email": patch
---

The feedback consumer calls `onUndeliverable` with `soft-bounce` on every transient bounce at or past the threshold, not only on the one that reaches it. An app that clears a soft-bounce flag (for example after the user says the inbox works again) now flags the address again on its next bounce, instead of waiting for the 14-day window to empty. The hook already runs at least once per event, so it must be idempotent, and a flag guard such as `emailUndeliverableAt: null` keeps the extra calls harmless.
