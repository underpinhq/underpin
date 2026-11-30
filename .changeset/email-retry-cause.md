---
"@underpin/email": patch
---

`EmailRetryError` now carries what the send threw. A notification channel that throws used to surface only as `channel-error`. The error now holds the original error as `cause` and adds its message, for example `The ad-reminder email will be retried: channel-error (SES timed out).`, so an error reporter shows the real failure.
