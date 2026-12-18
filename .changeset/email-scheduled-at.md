---
"@underpin/email": minor
---

Add `scheduledAt` to the email message. The Chute transport sends it to Chute, which holds the email until that time, so a follow-up can go out a week after a purchase. The SES and Mailpit transports cannot hold an email: they refuse one with `scheduledAt` with the `invalid-message` code instead of sending it early. A Chute server without scheduling refuses the field too, so deploy Chute first.
