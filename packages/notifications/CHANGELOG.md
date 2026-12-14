# @underpin/notifications

## 0.5.2

### Patch Changes

- Reissue 0.5.1 because npm never made it available for installation. The public API and runtime behavior are unchanged. ([3ecd527](https://github.com/underpinhq/underpin/commit/3ecd527dcf54e1a1380ea34d5e04113b791e7d4a))

## 0.5.1

### Patch Changes

- Clarify when `notify` adds an unsubscribe token to the preferences link. Only the shared `unsubscribe.preferencesUrl` gets a token, and only for categories users can turn off. ([0414a90](https://github.com/underpinhq/underpin/commit/0414a901174c1bfc7b5411bcf7b7e4450a0c8f0b))
- Updated dependencies
  - @underpin/email@0.17.2

## 0.5.0

### Minor Changes

- Add `createChutePreferenceStore`, which keeps the preferences in a Chute workspace, with each category as a topic of the same key. It takes the client from `@underpin/email/chute` and a `getEmail` that gives the reader's address for a user ID. `createEmailChannel` takes a new `topics` option, which names each unsubscribable category's email with a topic of the same key. The email channel now adds no `List-Unsubscribe` headers to a message with a `topic`, since Chute adds its own. ([517343a](https://github.com/underpinhq/underpin/commit/517343ac32ef5649679235db1e8c8764108546e5))

  The `@underpin/email` peer range is now `>=0.11.0`, the first version whose Chute transport sends `topic`.

### Patch Changes

- Updated dependencies
  - @underpin/email@0.12.0

## 0.4.0

### Minor Changes

- Skip undeliverable recipients and unsubscribe from everything after a complaint. `isUndeliverable(recipient, channel)` on `createNotifications` makes `notify` skip a recipient in every category, with the reason `undeliverable`, such as an address that bounced. `notifications.unsubscribeAll(userId, { channels })` turns off every unsubscribable category in every scope the user has a row for, for the `onUndeliverable` hook of `createSesFeedbackConsumer` in `@underpin/email` 0.8. ([0def545](https://github.com/underpinhq/underpin/commit/0def5454eaab73ea77548376df1ee7a72e7f96ae))

### Patch Changes

- Updated dependencies
  - @underpin/email@0.8.0

## 0.3.0

### Minor Changes

- Add `@underpin/notifications/pg-boss`. `createEmailQueueNotifications(notifications, { templates, content, preferencesUrl })` returns the `send` hook for `createEmailQueue` from `@underpin/email/pg-boss`: a job of a listed template sends through `notify`, with the job's `userId` and `to` as the recipient. It replaces the hand-written recipe from the README. ([6f23b69](https://github.com/underpinhq/underpin/commit/6f23b69d0685c0bcbc03d4be5da917b512b9c605))

  `notify` takes a `preferencesUrl` per call, as a URL or a function of the target that may return `undefined` for no link. It replaces `unsubscribe.preferencesUrl` in that call's links, so the footer link can depend on the workspace or the reader. A call's page never carries the unsubscribe token, which stays on the unsubscribe link. A path resolves against `unsubscribe.url`, and a URL that does not parse leaves the link out instead of failing the send. `NotificationOutcome` now carries the channel's `delivery`, so the email channel's outcome fits `EmailSendOutcome` without a cast.

### Patch Changes

- Updated dependencies
  - @underpin/email@0.7.0

## 0.2.0

### Minor Changes

- Add a Prisma preference store and a customizable unsubscribe page: ([034bfca](https://github.com/underpinhq/underpin/commit/034bfca635ba910ff60b39a3995211a54467b407))

  - `@underpin/notifications/prisma`: `createPrismaNotificationPreferenceStore(db.notificationPreference)` implements `NotificationPreferenceStore` over a Prisma model. `userField` names another reader column, such as `recipientId`. `@prisma/client` is an optional peer and is never imported.
  - `unsubscribe.page` brands the page a reader sees after opening the link in a browser, with `productName`, `logoUrl`, `accentColor` and `text`, or replaces it with `render`. `renderUnsubscribePage` renders the default page on its own.
  - The confirmation form now posts to the configured `unsubscribe.url` instead of the request's own URL, so an app behind a proxy no longer rebuilds the request before calling `handleUnsubscribe`.
  - The default page has a new design that follows the reader's light or dark mode, and its sentences use the category label in lower case ("Unsubscribe from site reports emails?").

  GET still never unsubscribes, and POST still unsubscribes in one click, as RFC 8058 requires.

### Patch Changes

- Updated dependencies
  - @underpin/email@0.6.0

## 0.1.0

### Minor Changes

- Add `@underpin/notifications`. `createNotifications` takes categories declared in code (with a default and whether users may turn them off), the channels, a preference store and an unsubscribe secret. `define` declares a notification type with its category and per-channel content, and `notify` checks the user's preference on each channel, then sends or records a skip with the reason `preference-disabled`. A preference row can name a scope, such as a site, and a missing row means the category default. ([dbde312](https://github.com/underpinhq/underpin/commit/dbde312e2d7d8a5b74f5cc2757c3300da74f32d4))

  `createEmailChannel` sends through `createEmailDelivery` from `@underpin/email` 0.5.0 or later, a peer dependency, or any sender with the same `send` and `skip` methods. Each channel gets the dedupe key with its ID in front, such as `email:no-traffic-site_1`, and a channel that throws resolves `retry` without hiding the other channels' outcomes. Every email in a category users may turn off carries the RFC 8058 `List-Unsubscribe` and `List-Unsubscribe-Post` headers with a signed token. `handleUnsubscribe` answers the one-click POST and disables that one category. On GET it never unsubscribes: it redirects to the preferences page, or shows a form that confirms with a POST. `getPreferences` and `setPreference` back a settings page. The README has the Prisma model and store.
