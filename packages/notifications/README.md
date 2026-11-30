# @underpin/notifications

Notification categories, per-channel preferences and one-click unsubscribe for a server app. Email is the first channel, and the channel is an interface, so others can follow.

Auth and account emails, such as sign-in links, verification codes and password resets, do not go through this package. Send those with the mailer directly: a user cannot turn them off.

## Setup

Install it next to `@underpin/email` 0.5.0 or later, which is a peer dependency:

```bash
bun add @underpin/notifications @underpin/email
```

Declare the categories in code, then create one instance for the app:

```ts
import { createEmailDelivery } from "@underpin/email"
import { createEmailChannel, createNotifications } from "@underpin/notifications"

export const notifications = createNotifications({
  categories: [
    {
      id: "site-reports",
      label: "Site reports",
      description: "Weekly traffic summaries and alerts about your sites.",
      defaultEnabled: true,
      unsubscribable: true,
    },
    {
      id: "billing",
      label: "Billing",
      description: "Receipts and failed payments.",
      defaultEnabled: true,
      unsubscribable: false,
    },
  ],
  channels: {
    email: createEmailChannel(createEmailDelivery({ mailer, store: emailDeliveryStore })),
  },
  preferences: notificationPreferenceStore,
  unsubscribe: {
    secret: env.UNSUBSCRIBE_SECRET,
    url: `${env.APP_URL}/api/unsubscribe`,
    preferencesUrl: `${env.APP_URL}/settings/notifications`,
  },
})
```

A category with `unsubscribable: false` is always on, and its emails carry no unsubscribe headers. `defaultEnabled` applies to every user without a preference row.

The secret signs the unsubscribe tokens and must be at least 32 characters long. Changing it invalidates every unsubscribe link already sent. The unsubscribe `url` must use HTTPS, except on `localhost`.

The email channel sends through `createEmailDelivery` from [`@underpin/email`](../email), so each notification is sent once per dedupe key and lands in the delivery table. Any object with the same `send` and `skip` methods works in its place.

## Notification types

A type names its category and gives the content for each channel it supports. The email builder returns the message without `to`, and the channel adds the recipient:

```tsx
export const noTraffic = notifications.define({
  id: "no-traffic",
  category: "site-reports",
  channels: {
    email: (props: { domain: string }, links) => ({
      subject: `No visits on ${props.domain} yet`,
      react: <NoTrafficEmail domain={props.domain} preferencesUrl={links.preferencesUrl} />,
    }),
  },
})
```

The type of `props` in the builder sets the props `notify` takes. `links.unsubscribeUrl` and `links.preferencesUrl` carry a token for this user, category and channel. Use `preferencesUrl` for the footer link. In a category that cannot be turned off, `preferencesUrl` is the plain page and `unsubscribeUrl` is unset.

## Sending

```ts
const result = await notifications.notify(noTraffic, {
  recipient: { userId: user.id, email: user.email, name: user.name },
  props: { domain: site.domain },
  dedupeKey: `no-traffic-${site.id}-${user.id}`,
  scope: site.id,
})

if (result.email?.status === "retry") {
  throw new Error("Retry the notification job")
}
```

`notify` checks the user's preference on each channel the type supports. When the preference is on, it builds the content and delivers it. When it is off, the channel records a skip with the reason `preference-disabled`: the email delivery table gets a `skipped` row, and a later `notify` with the same key resolves as `duplicate`. The result holds one outcome per channel, with the statuses of `createEmailDelivery` (`sent`, `skipped`, `duplicate`, `failed` or `retry`).

Each channel receives the key with its own ID in front, so the email delivery table stores `email:no-traffic-site_1-user_1` for the call above. Look rows up by that key.

The channels settle on their own. A channel that throws, such as on a lost database connection, resolves `{ status: "retry", error: { code: "channel-error" }, cause }`, and the other channels keep their outcomes. Throw from the job on any `retry`. The channels that already sent resolve `duplicate` on the next run.

## Preferences

A preference row is one user, category, channel and scope, with `enabled`. The scope narrows a row to one part of the account, such as a site. A missing row means the category default:

1. A row for the scope that `notify` passed wins.
2. Otherwise the row for every scope (an empty `scope`) applies.
3. Otherwise `defaultEnabled` applies.

For a settings page, `getPreferences(userId, { scope })` resolves every category on every channel, with `enabled` and whether the default applies (`isDefault`). `setPreference(userId, { category, channel, enabled, scope })` writes one row. It throws for an unknown category or channel, and when asked to turn off a category with `unsubscribable: false`.

## One-click unsubscribe

Every email in an unsubscribable category carries the two headers [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058) defines:

```
List-Unsubscribe: <https://app.example.com/api/unsubscribe?token=...>
List-Unsubscribe-Post: List-Unsubscribe=One-Click
```

Gmail requires one-click unsubscribe on marketing and subscribed messages from bulk senders ([Gmail email sender guidelines](https://support.google.com/a/answer/81126)). The mail client POSTs `List-Unsubscribe=One-Click` to the URL, with no cookies. Serve the URL with `handleUnsubscribe`, which takes a standard `Request` and returns a `Response`:

```ts
// Hono
app.on(["GET", "POST"], "/api/unsubscribe", context => notifications.handleUnsubscribe(context.req.raw))

// Next.js route handler
export const POST = (request: Request) => notifications.handleUnsubscribe(request)
export const GET = POST
```

A POST with a valid token disables the one category, channel and scope the token names, and answers `200`. An invalid token answers `400`. A GET never unsubscribes, because RFC 8058 forbids it: link scanners follow links. Mail clients without one-click support open the URL in a browser, so a GET redirects to `preferencesUrl` with the token. Without `preferencesUrl`, it shows a short page that names the category and confirms with a button, which POSTs to the same URL. An invalid token shows an error page with a `400`.

On the preferences page, `notifications.verifyToken(token)` returns `{ userId, category, channel, scope }` for a valid token, so the page can show that category to a reader who is not signed in. `notifications.unsubscribe(token)` does what the POST does, for a page button.

### DKIM signature

RFC 8058 requires a valid DKIM signature that covers both `List-Unsubscribe` and `List-Unsubscribe-Post`. The [SES Easy DKIM documentation](https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dkim-easy.html) does not list the headers SES signs, and neither do the [DKIM overview](https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dkim.html) and [subscription management](https://docs.aws.amazon.com/ses/latest/dg/sending-email-subscription-management.html) pages. So check one delivered message before relying on it. Open the original message in Gmail, find the `DKIM-Signature` header whose `d=` is your domain, and confirm that its `h=` tag names `List-Unsubscribe` and `List-Unsubscribe-Post`.

SES's own subscription management (`ListManagementOptions`) is the other way to get these headers. It replaces any `List-Unsubscribe` headers in the message, and it keeps unsubscribes in SES contact lists rather than in your preference table, so it does not fit this package.

### Tokens

A token is the target (`userId`, `category`, `channel`, `scope`) as base64url JSON, a period, and its HMAC-SHA256 signature with the secret. Tokens never expire, because a link in an old email must keep working. A changed payload or signature fails verification, and so does a token for a category that cannot be turned off. `createUnsubscribeToken`, `verifyUnsubscribeToken` and `getUnsubscribeHeaders` are exported for custom flows.

## Prisma store

The app implements `NotificationPreferenceStore` over its own table. With Prisma, add this model, plus a relation to your `User` model if you want one:

```prisma
model NotificationPreference {
  id        String   @id @default(cuid())
  userId    String
  category  String
  channel   String
  scope     String   @default("")
  enabled   Boolean
  updatedAt DateTime @updatedAt

  @@unique([userId, category, channel, scope])
}
```

`scope` is an empty string, not `NULL`, for the row that covers every scope. PostgreSQL treats two `NULL` values as distinct in a unique index, and Prisma does not accept `null` in a compound unique `where`, so `upsert` would not work with a nullable scope.

Then the store:

```ts
import type { NotificationPreferenceStore } from "@underpin/notifications"
import { db } from "~/lib/db"

export const notificationPreferenceStore: NotificationPreferenceStore = {
  async list(userId) {
    return await db.notificationPreference.findMany({
      where: { userId },
      select: { category: true, channel: true, scope: true, enabled: true },
    })
  },

  async set(userId, { category, channel, scope, enabled }) {
    await db.notificationPreference.upsert({
      where: { userId_category_channel_scope: { userId, category, channel, scope } },
      create: { userId, category, channel, scope, enabled },
      update: { enabled },
    })
  },
}
```

The email channel also needs the delivery table from [`@underpin/email`](../email#prisma-store).

## Other channels

A channel implements `NotificationChannel<Content>`: `deliver` receives the type, category, dedupe key, recipient, the content its builder produced and the links, and `skip` records a skipped notification with its reason. Both resolve a `NotificationOutcome`. Add the channel to `channels`, and types can give content for it next to `email`.
