# @underpin/notifications

## 0.1.0

### Minor Changes

- Add `@underpin/notifications`. `createNotifications` takes categories declared in code (with a default and whether users may turn them off), the channels, a preference store and an unsubscribe secret. `define` declares a notification type with its category and per-channel content, and `notify` checks the user's preference on each channel, then sends or records a skip with the reason `preference-disabled`. A preference row can name a scope, such as a site, and a missing row means the category default. ([dbde312](https://github.com/underpinhq/underpin/commit/dbde312e2d7d8a5b74f5cc2757c3300da74f32d4))

  `createEmailChannel` sends through `createEmailDelivery` from `@underpin/email` 0.5.0 or later, a peer dependency, or any sender with the same `send` and `skip` methods. Each channel gets the dedupe key with its ID in front, such as `email:no-traffic-site_1`, and a channel that throws resolves `retry` without hiding the other channels' outcomes. Every email in a category users may turn off carries the RFC 8058 `List-Unsubscribe` and `List-Unsubscribe-Post` headers with a signed token. `handleUnsubscribe` answers the one-click POST and disables that one category. On GET it never unsubscribes: it redirects to the preferences page, or shows a form that confirms with a POST. `getPreferences` and `setPreference` back a settings page. The README has the Prisma model and store.
