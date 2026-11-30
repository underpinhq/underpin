---
"@underpin/notifications": minor
---

Add a Prisma preference store and a customizable unsubscribe page:

- `@underpin/notifications/prisma`: `createPrismaNotificationPreferenceStore(db.notificationPreference)` implements `NotificationPreferenceStore` over a Prisma model. `userField` names another reader column, such as `recipientId`. `@prisma/client` is an optional peer and is never imported.
- `unsubscribe.page` brands the page a reader sees after opening the link in a browser, with `productName`, `logoUrl`, `accentColor` and `text`, or replaces it with `render`. `renderUnsubscribePage` renders the default page on its own.
- The confirmation form now posts to the configured `unsubscribe.url` instead of the request's own URL, so an app behind a proxy no longer rebuilds the request before calling `handleUnsubscribe`.
- The default page has a new design that follows the reader's light or dark mode, and its sentences use the category label in lower case ("Unsubscribe from site reports emails?").

GET still never unsubscribes, and POST still unsubscribes in one click, as RFC 8058 requires.
