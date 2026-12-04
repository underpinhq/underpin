---
"@underpin/email": minor
---

Add `isAccepted`, which returns `true` only when the transport accepted the email and will send it. Unlike `isSent`, it returns `false` for a dry run and for an email Chute takes but skips, such as one to an unsubscribed recipient. Use it where the email must really go out, such as a job that reports how many people it notified. The new `MailerAcceptedResult` type is what it narrows to.
