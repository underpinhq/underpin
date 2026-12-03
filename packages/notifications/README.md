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

`preferencesUrl` on a `notify` call replaces `unsubscribe.preferencesUrl` in that call's links, such as for a page per workspace. It takes a URL or a function that receives the target (`userId`, `category`, `channel`, `scope`) and returns a URL, or `undefined` for no link. A path, such as `/settings/notifications`, resolves against `unsubscribe.url`. A URL that does not parse leaves the link out and logs one warning, and the notification still sends.

Unlike the shared page, a call's page never gets the unsubscribe token. The token names the reader and never expires, so it stays on the unsubscribe link and the `List-Unsubscribe` header, out of the browser history, logs and `Referer` headers a settings page would put it in. `handleUnsubscribe` still redirects a browser to `unsubscribe.preferencesUrl`, so an app can link a signed-in settings page in emails and keep the signed-out confirmation page for the unsubscribe link:

```ts
await notifications.notify(noTraffic, {
  ...input,
  preferencesUrl: ({ scope }) => `${env.APP_URL}/sites/${scope}/settings/notifications`,
})
```

Each channel receives the key with its own ID in front, so the email delivery table stores `email:no-traffic-site_1-user_1` for the call above. Look rows up by that key.

The channels settle on their own. A channel that throws, such as on a lost database connection, resolves `{ status: "retry", error: { code: "channel-error" }, cause }`, and the other channels keep their outcomes. An outcome also carries `delivery`, the channel's record, when the channel has one. The email channel passes the delivery row through, so `result.email` fits `EmailSendOutcome` from `@underpin/email` without a cast. Throw from the job on any `retry`. The channels that already sent resolve `duplicate` on the next run.

## Undeliverable recipients

An address that bounced for good, or a reader who marked an email as spam, should get no more notifications. `isUndeliverable` on `createNotifications` names those recipients:

```ts
export const notifications = createNotifications({
  // ...
  isUndeliverable: async ({ userId }, channel) => {
    if (channel !== "email") return false

    const user = await db.user.findUnique({ where: { id: userId }, select: { emailUndeliverableAt: true } })
    return Boolean(user?.emailUndeliverableAt)
  },
})
```

`notify` calls it for each channel, before the preference check. When it returns `true`, the channel records a skip with the reason `undeliverable`, in every category, including the ones a user cannot turn off. The outcome is `skipped`, so a queued notification completes and its `onSent` never runs. A later `notify` with the same key resolves as `duplicate`, as after any skip. When it throws, the channel resolves `retry`. Emails sent outside `notify`, such as sign-in links, are not affected.

After a spam complaint, `unsubscribeAll(userId, { channels })` turns off every category with `unsubscribable: true` on the given channels, or on every channel by default. It writes a disabled row for the scope that covers everything and for each scope the user already has a row for, so a scoped row the user turned on cannot outrank it. Call it from the `onUndeliverable` hook of `createSesFeedbackConsumer` in [`@underpin/email`](../email#bounces-and-complaints):

```ts
onUndeliverable: async ({ email, kind }) => {
  // Not `mode: "insensitive"`: it compiles to an unescaped ILIKE, where `_` matches any character.
  const user = await db.user.findFirst({ where: { email: email.toLowerCase() } })
  if (!user) return

  if (kind === "complaint") {
    await notifications.unsubscribeAll(user.id, { channels: ["email"] })
  }
  // ...flag the user as undeliverable.
}
```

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
app.on(["GET", "POST"], "/api/unsubscribe", context =>
  notifications.handleUnsubscribe(context.req.raw),
)

// Next.js route handler
export const POST = (request: Request) => notifications.handleUnsubscribe(request)
export const GET = POST
```

A POST with a valid token disables the one category, channel and scope the token names, and answers `200`. An invalid token answers `400`. A GET never unsubscribes, because RFC 8058 forbids it: link scanners follow links. Mail clients without one-click support open the URL in a browser, so a GET redirects to `preferencesUrl` with the token. Without `preferencesUrl`, it shows a page that names the category and confirms with a button. An invalid token shows an error page with a `400`.

The button POSTs to the configured `url`, never to the request's own URL. Behind a proxy, the request can arrive on an internal HTTP address that the public origin would redirect, turning the POST into a GET, so the route passes the request through as it is.

### Unsubscribe page

The page is one centered card that follows the reader's light or dark mode. `unsubscribe.page` brands it and changes its wording:

```ts
unsubscribe: {
  secret: env.UNSUBSCRIBE_SECRET,
  url: `${env.APP_URL}/api/unsubscribe`,
  page: {
    productName: "Example",
    logoUrl: "https://example.com/logo.png",
    accentColor: "#4f46e5",
    text: { confirmButton: "Turn off" },
  },
},
```

`accentColor` colors the button and takes a hex, `rgb()`, `hsl()` or `oklch()` color. The button text is white, so pick a color dark enough for it. `logoUrl` is an absolute HTTP or HTTPS image URL, shown in place of the product name. Links use the text color. `text` overrides any of `confirmTitle`, `confirmBody`, `confirmButton`, `unsubscribedTitle`, `unsubscribedBody`, `preferencesLink`, `invalidTitle` and `invalidBody`. The functions among them receive the category label in lower case, so "Site reports" reads "site reports" inside a sentence. A word with more than its first letter capitalized, such as "SEO", keeps its case.

`page.render(page)` replaces the whole page. It receives `{ kind: "confirm", label, actionUrl }`, `{ kind: "unsubscribed", label, preferencesUrl? }` or `{ kind: "invalid" }` and returns the HTML, which it must escape itself. `renderUnsubscribePage(page, options)` renders the default page on its own, for previews. It throws for an accent color or a logo URL that could break out of the page, as `createNotifications` does at startup.

On the preferences page, `notifications.verifyToken(token)` returns `{ userId, category, channel, scope }` for a valid token, so the page can show that category to a reader who is not signed in. `notifications.unsubscribe(token)` does what the POST does, for a page button.

### DKIM signature

RFC 8058 requires a valid DKIM signature that covers both `List-Unsubscribe` and `List-Unsubscribe-Post`. The [SES Easy DKIM documentation](https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dkim-easy.html) does not list the headers SES signs, and neither do the [DKIM overview](https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dkim.html) and [subscription management](https://docs.aws.amazon.com/ses/latest/dg/sending-email-subscription-management.html) pages. So check one delivered message before relying on it. Open the original message in Gmail, find the `DKIM-Signature` header whose `d=` is your domain, and confirm that its `h=` tag names `List-Unsubscribe` and `List-Unsubscribe-Post`.

SES's own subscription management (`ListManagementOptions`) is the other way to get these headers. It replaces any `List-Unsubscribe` headers in the message, and it keeps unsubscribes in SES contact lists rather than in your preference table, so it does not fit this package.

### Tokens

A token is the target (`userId`, `category`, `channel`, `scope`) as base64url JSON, a period, and its HMAC-SHA256 signature with the secret. Tokens never expire, because a link in an old email must keep working. A changed payload or signature fails verification, and so does a token for a category that cannot be turned off. `createUnsubscribeToken`, `verifyUnsubscribeToken` and `getUnsubscribeHeaders` are exported for custom flows.

## Prisma store

`@underpin/notifications/prisma` implements `NotificationPreferenceStore` over a Prisma model. Add this model, plus a relation to your `User` model if you want one:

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

Then pass the model to the store:

```ts
import { createPrismaNotificationPreferenceStore } from "@underpin/notifications/prisma"

const preferences = createPrismaNotificationPreferenceStore(db.notificationPreference)
```

When the reader's column has another name, such as `recipientId` for readers who are not all users, pass it as `userField`. The unique index must then be `@@unique([recipientId, category, channel, scope])`:

```ts
createPrismaNotificationPreferenceStore(db.notificationPreference, { userField: "recipientId" })
```

The store never imports `@prisma/client`: it takes any object with the model's `findMany` and `upsert`, so each app's generated client fits, and a wrong `userField` fails to type-check. It needs TypeScript 5.4 or later.

The email channel also needs the delivery table from [`@underpin/email`](../email#prisma-store).

## Chute store

`createChutePreferenceStore` keeps the preferences in a [Chute](../email#chute) workspace instead of a table. Each category is a Chute topic with the same key, so the settings page, `notify` and the one-click links read and write the reader's choice in Chute. A reader who unsubscribed from a link in a Chute email sees the toggle off and can turn it back on in the app.

```ts
import { createChute } from "@underpin/email/chute"
import { createChutePreferenceStore } from "@underpin/notifications"

const chute = createChute({ url: env.CHUTE_URL, apiKey: env.CHUTE_API_KEY, workspace: "example" })

const preferences = createChutePreferenceStore(chute, {
  getEmail: async userId => (await db.user.findUniqueOrThrow({ where: { id: userId } })).email,
})
```

Chute keys its contacts by email, so `getEmail` gives the reader's address for a user ID. When a reader changes their address, the app copies their choices to the new address, since Chute starts a new contact for it. Chute holds one email choice per topic, so `set` throws for another channel or a scope. A Chute failure throws from `notify`, `getPreferences` and `setPreference`, and turning a topic back on for a reader who complained or unsubscribed from everything throws `ChuteResubscribeError` from `@underpin/email/chute`.

Create the email channel with `topics: true` so every email in an unsubscribable category carries the category as its Chute topic, and the email builders never name one:

```ts
const notifications = createNotifications({
  categories,
  channels: { email: createEmailChannel(emailDelivery, { topics: true }) },
  preferences,
  unsubscribe: { secret, url },
})
```

A topic the content sets itself wins, and a category that cannot be turned off gets no topic. An email with a topic carries no `List-Unsubscribe` headers from this package: Chute adds its own one-click headers and its preferences link for the topic. Links sent before the switch keep working, since `handleUnsubscribe` still verifies their tokens and writes the choice to Chute.

## Adopting in an app

1. Add the `NotificationPreference` model above and the `EmailDelivery` model from [`@underpin/email`](../email#prisma-store), and run a migration.
2. Set `UNSUBSCRIBE_SECRET` to a random string of at least 32 characters, and keep it: changing it breaks every link already sent.
3. Declare the categories and create one `createNotifications` instance with `createEmailChannel(emailDelivery)`, `createPrismaNotificationPreferenceStore(db.notificationPreference)` and `unsubscribe: { secret, url, page }`.
4. Serve `url` with `handleUnsubscribe` for both GET and POST, with no auth and no CSRF check: the signed token is the proof.
5. Define a notification type for each email a reader can turn off, and send it with `notify`, or list its template in `createEmailQueueNotifications` as below.
6. Link `links.preferencesUrl` or `links.unsubscribeUrl` in the email footer.

### With the email queue

`@underpin/notifications/pg-boss` routes the `@underpin/email/pg-boss` queue's jobs (`@underpin/email` 0.6.0 or later) through `notify`. List each template a reader can turn off with its category, and pass the result's `send` to the queue:

```ts
import { createEmailQueue, type QueuedEmail } from "@underpin/email/pg-boss"
import { createEmailQueueNotifications } from "@underpin/notifications/pg-boss"

const queueNotifications = createEmailQueueNotifications(notifications, {
  templates: { "ad-reminder": "reminders", "no-traffic": "site-reports" },
  // Adds the footer to the rendered message.
  content: (content, links) =>
    links.unsubscribeUrl
      ? { ...content, react: <EmailFooter links={links}>{content.react}</EmailFooter> }
      : content,
  // Annotate `email` to type its context.
  preferencesUrl: (email: QueuedEmail<JobContext>) =>
    email.context?.workspaceId && `${env.APP_URL}/${email.context.workspaceId}/settings`,
})

export const emailQueue = createEmailQueue<JobContext>({
  templates: [AdReminder, NoTraffic, Receipt],
  delivery: emailDelivery,
  send: queueNotifications.send,
})
```

A job of a listed template sends through `notify` with the job's dedupe key, so the reader's preference applies and the one-click headers are added. With Chute, create the `email` channel with `createEmailChannel(emailDelivery, { topics: true })`: a listed job then carries its category as the topic and no one-click headers of its own. The recipient is the job's `userId` and `to`. A listed job without `userId` resolves `failed` with the code `missing-user-id`, which the queue logs and completes, since no retry adds a reader. Every other template sends through the queue's `delivery`. The queue's `onSent` still runs only for a delivered email, never for one the preference skipped.

`content` receives the rendered message, the links and the job, and returns the message to send. `preferencesUrl` gives one job's preferences page, without the token, or `undefined` for none. `queueNotifications.types` maps each listed `emailType` to its notification type, such as to list the categories a settings page shows.

## Other channels

A channel implements `NotificationChannel<Content>`: `deliver` receives the type, category, dedupe key, recipient, the content its builder produced and the links, and `skip` records a skipped notification with its reason. Both resolve a `NotificationOutcome`. Add the channel to `channels`, and types can give content for it next to `email`.
