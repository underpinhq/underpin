---
"@underpin/notifications": minor
---

Skip undeliverable recipients and unsubscribe from everything after a complaint. `isUndeliverable(recipient, channel)` on `createNotifications` makes `notify` skip a recipient in every category, with the reason `undeliverable`, such as an address that bounced. `notifications.unsubscribeAll(userId, { channels })` turns off every unsubscribable category in every scope the user has a row for, for the `onUndeliverable` hook of `createSesFeedbackConsumer` in `@underpin/email` 0.8.
