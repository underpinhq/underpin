---
"@underpin/notifications": minor
---

Add `@underpin/notifications`. `createNotifications` takes categories declared in code (with a default and whether users may turn them off), the channels, a preference store and an unsubscribe secret. `define` declares a notification type with its category and per-channel content, and `notify` checks the user's preference on each channel, then sends or records a skip with the reason `preference-disabled`. A preference row can name a scope, such as a site, and a missing row means the category default.

`createEmailChannel` sends through `createEmailDelivery` from `@underpin/email`, or any sender with the same `send` and `skip` methods. Every email in a category users may turn off carries the RFC 8058 `List-Unsubscribe` and `List-Unsubscribe-Post` headers with a signed token. `handleUnsubscribe` answers the one-click POST and disables that one category, and `getPreferences` and `setPreference` back a settings page. The README has the Prisma model and store.
