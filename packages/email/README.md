# @underpin/email

Send rendered email through Amazon Simple Email Service (SES) v2 from a server.

## Setup

An app needs one mailer, created once and reused across sends. The mailer comes from `@underpin/email/react`, so install `react`, `react-dom` and `react-email` (6.0 or later) next to the package:

```ts
import { createSesTransport } from "@underpin/email"
import { createReactMailer } from "@underpin/email/react"

export const mailer = createReactMailer({
  transport: createSesTransport(),
  from: "Example <mail@example.com>",
  replyTo: "support@example.com",
  dryRun: process.env.NODE_ENV !== "production",
})
```

The transport reads its region and credentials through the Amazon Web Services (AWS) SDK's default chains. In production, set these environment variables:

```bash
AWS_REGION=eu-central-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

`createSesTransport` also accepts `region`, `credentials` and `configurationSet` to override the defaults. When no region resolves, each send is rejected with the `region-unavailable` code and makes no request. Without `configurationSet`, SES applies the sending identity's default configuration set, if the identity has one.

## Sending

`mailer.send` resolves when SES accepts the email and throws an `EmailSendError` when it does not:

```ts
import { EmailSendError } from "@underpin/email"

await mailer.send({
  to: "reader@example.net",
  subject: "Your sign-in link",
  html: "<p>Sign in to Example.</p>",
  text: "Sign in to Example.",
})
```

Use `send` wherever a missing email should fail the request, such as sign-in links and verification codes. Use `mailer.trySend` where a send must never throw, such as a notification batch or a scheduled job. It resolves the result instead:

```ts
import { isSent } from "@underpin/email"

const result = await mailer.trySend(notification)

if (!isSent(result)) {
  failed++
}
```

| Result | Meaning |
| --- | --- |
| `accepted` | SES accepted the request and supplied a `messageId`. Check SES events for delivery. |
| `skipped` | The mailer runs with `dryRun` and sent nothing. |
| `rejected` | The request failed locally or SES explicitly refused it. Check the error code before deciding whether to retry. |
| `ambiguous` | SES may have accepted the message. A timeout, server error, or missing message ID can leave the outcome unknown. |

`isSent` returns `true` for `accepted` and `skipped`, so flows that need the email also work locally. `send` throws for `rejected` and `ambiguous`.

`isAccepted` returns `true` only when the transport accepted the email and will send it. A dry run returns `false`, and so does an email Chute takes but skips, such as one to an unsubscribed recipient. Use it where the email must really go out, such as a job that reports how many people it notified.

Each recipient field (`to`, `cc`, `bcc`, and `replyTo`) accepts one address or an array. Supply `html`, `text`, or both. Use `tags` for SES message tags and `headers` for custom headers with string values. A message can set its own `replyTo` to override the default. `dedupeKey` names one email for a transport that stores emails, such as [Chute](#chute), and `topic` names the subscription topic Chute checks. The SES and Mailpit transports ignore both.

## Addresses

Every address field (`from`, `to`, `cc`, `bcc`, and `replyTo`) takes a string or an object with an `email` and an optional `name`, alone or in an array:

```ts
await mailer.send({
  to: { email: user.email, name: user.name },
  cc: ["owner@example.net", { email: "team@example.net", name: "Team, Example" }],
  subject: "Welcome",
  text: "Welcome to Example.",
})
```

The mailer formats each object as `Name <email>` before it calls the transport, so a custom `EmailTransport` still receives only strings. A name with special characters such as commas or quotes is quoted, so `Team, Example` stays one recipient. A name with non-ASCII characters, such as `Łukasz`, is encoded with MIME encoded-word syntax ([RFC 2047](https://www.rfc-editor.org/rfc/rfc2047)), which [SES requires](https://docs.aws.amazon.com/ses/latest/dg/send-email-raw.html) for Unicode display names. A string passes through unchanged, so encode any non-ASCII name in it yourself. The email part itself must be 7-bit ASCII, with a non-ASCII domain encoded as Punycode.

## Retries

Every send makes one attempt. `isRetryable` tells a job queue whether a failed send is worth another attempt. It takes a result or a thrown `EmailSendError`:

```ts
import { isRetryable } from "@underpin/email"

const result = await mailer.trySend(email)

if (isRetryable(result)) {
  throw new Error("Retry the email job")
}
```

| Code | Retryable |
| --- | --- |
| `throttled` | Yes |
| `send-unconfirmed`, `missing-message-id` (the `ambiguous` results) | Yes, but SES may have sent the first attempt |
| `credentials-unavailable`, `region-unavailable` | Yes. A fix to the configuration and a redeploy let the same email go out. |
| `ses-rejected` with `providerCode` `SendingPausedException` or `AccountSuspendedException` | Yes. The account blocks every send until someone resolves it in AWS. |
| Any other `ses-rejected`, `invalid-message`, and `address-rejected` | No |

A retry after an `ambiguous` result can deliver a duplicate. Retry those only where a duplicate is acceptable, and use a message tag to match the send with SES events if the response is lost.

### Inline retries

An email a reader is waiting for, such as a sign-in link or a verification code, cannot wait for a job queue. `sendWithRetry` sends it now and tries again after 500 ms and 1.5 s while the failure is retryable, then resolves the last result:

```ts
import { isSent, sendWithRetry } from "@underpin/email"

const result = await sendWithRetry(mailer, { to: user.email, subject: "Your sign-in link", react: <SignIn url={url} /> })

if (!isSent(result)) {
  logger.error("Sign-in email failed", { code: result.error.code })
}
```

It never throws for a failed send. Pass `{ delaysMs }` for other waits. A retry after an `ambiguous` result can deliver a second copy, which beats a sign-in link that never arrives.

## Delivery table

`createEmailDelivery` sends each email at most once per `dedupeKey` and records the outcome in a table the app owns. Use it for emails a job queue sends, such as pg-boss jobs, where a job can run twice. It works with `createReactMailer`, or any object with the same `trySend`:

```ts
import { createEmailDelivery } from "@underpin/email"

export const delivery = createEmailDelivery({ mailer, store: emailDeliveryStore })

const result = await delivery.send(
  { to: user.email, subject: "Your first site is live", react: <FirstSiteEmail /> },
  { type: "first-site", dedupeKey: `first-site-${user.id}` },
)

if (result.status === "retry") {
  throw new Error("Retry the email job")
}
```

`send` creates the row for the key, or claims the existing one, then sends and records the result. It never throws for a failed send, and it resolves one of these:

| Status | Meaning | Row |
| --- | --- | --- |
| `sent` | The transport accepted the email. | `sent`, with `providerMessageId` (the SES message ID) and `sentAt` |
| `skipped` | The mailer runs with `dryRun`, `skip` recorded the email, or the transport took it with a `skipReason`, such as [Chute](#chute) for an unsubscribed reader. | `skipped`, with a `reason` (`dry-run`, the reason `skip` got, or the `skipReason`). A transport's skip keeps its `providerMessageId` |
| `duplicate` | An earlier call with the key already sent or skipped the email. Nothing is sent. | Unchanged |
| `failed` | The transport refused the email for good. A later `send` with the same key tries again. When the message has no valid recipient, no row is written and `delivery` is unset. | `failed`, with the `error` code |
| `retry` | The send failed with a retryable error (see [Retries](#retries)), or another call is sending the same email now. | `pending`, with the `error` code, ready for the next run |

Throw from the job on `retry`, so the queue runs it again. The next run claims the same row. Each claim increments `attempts`, so a queue that gives up leaves the row `pending` with its count. A row left in `sending` for 10 minutes (`staleAfterMs`) counts as abandoned and is taken over. Until then, every run resolves `retry`. **Keep the queue's total retry window longer than `staleAfterMs`**, or a row left `sending` by a crashed worker uses up the retries and never sends. The [job queue](#job-queue) derives pg-boss retry options that do.

Run a side effect that needs the email, such as marking a reminder as sent, only when `isDelivered(result)` returns `true`. It is `true` for `sent`, and for a `duplicate` whose row was sent. A `duplicate` of a skipped row sent nothing, and a `failed` or `skipped` email never counts.

`skip` records an email the app decided not to send, with a reason such as `preference-disabled`. A `pending` or `failed` row for the key becomes the skip. A later `send` with the same key resolves as `duplicate`:

```ts
await delivery.skip({ type: "no-traffic", dedupeKey, to: user.email, reason: "preference-disabled" })
```

The table holds the recipient's address, because support needs to find a user's emails. The delivery helper logs nothing itself, and the mailer's failure logs never include the address. Only a `dryRun` mailer logs the full message.

Two gaps remain, and both need a retry to show up:

- **A crash after SES accepts the email** but before the row is updated leaves the row in `sending`. Once the row turns stale, the next run sends the email again, so the reader gets it twice.
- **An `ambiguous` result** (see [Retries](#retries)) puts the row back to `pending`. SES may have sent the first attempt, so the retry can deliver a duplicate.

### Pruning

`delivery.prune()` deletes the `sent`, `skipped` and `failed` rows created more than 30 days ago and resolves the count. `pending` and `sending` rows stay, because a queue may still retry them. Query those for stuck emails. Pass `{ olderThanDays }` for another window of at least 1 day. A shorter one throws a `RangeError`. Run it from a daily job. A key whose row was pruned can send again, so keep the window longer than any job's retries, and put a date or round in keys that should repeat, such as `weekly-digest-${user.id}-2026-48`.

### Prisma store

`@underpin/email/prisma` implements `EmailDeliveryStore` over a Prisma model. Add this model:

```prisma
enum EmailDeliveryStatus {
  pending
  sending
  sent
  failed
  skipped
}

model EmailDelivery {
  id                String              @id @default(cuid())
  type              String
  dedupeKey         String              @unique
  recipient         String
  status            EmailDeliveryStatus @default(pending)
  reason            String?
  providerMessageId String?
  attempts          Int                 @default(0)
  error             String?
  createdAt         DateTime            @default(now())
  updatedAt         DateTime            @updatedAt
  sentAt            DateTime?
  bounceType        String?
  bouncedAt         DateTime?
  complainedAt      DateTime?

  @@index([status, createdAt])
  @@index([providerMessageId])
}
```

Then pass the model to the store:

```ts
import { createEmailDelivery } from "@underpin/email"
import { createPrismaEmailDeliveryStore } from "@underpin/email/prisma"
import { db } from "~/lib/db"

export const emailDelivery = createEmailDelivery({
  mailer,
  store: createPrismaEmailDeliveryStore(db.emailDelivery),
})
```

The last three columns and indexes hold [bounces and complaints](#bounces-and-complaints). The store never imports `@prisma/client`: it takes any object with the model's `create`, `findUnique`, `findFirst`, `updateMany` and `deleteMany`, so each app's generated client fits. `create` resolves `undefined` on Prisma's unique violation (`P2002`), and `update` matches the expected `status` and `attempts` in its `where`, so of two racing workers only one wins. The `status` column may also be a `String`. Any other database works through your own `EmailDeliveryStore`: `create` must fail on a duplicate `dedupeKey`, `update` must apply only while the row still has the expected `status` and `attempts`, and `prune` must delete only the given statuses. The SES feedback consumer also needs `findByProviderMessageId`, which is optional for every other use.

## Bounces and complaints

SES reports an address that bounced or a reader who marked an email as spam. `createSesFeedbackConsumer` reads those events from an Amazon Simple Queue Service (SQS) queue, records them on the delivery row and calls `onUndeliverable`, so the app can flag the user:

```ts
import { createSesFeedbackConsumer } from "@underpin/email"
import { createPrismaEmailDeliveryStore } from "@underpin/email/prisma"

export const sesFeedback = createSesFeedbackConsumer({
  queueUrl: env.SES_FEEDBACK_QUEUE_URL,
  store: createPrismaEmailDeliveryStore(db.emailDelivery),
  onUndeliverable: async ({ email, kind, reason }) => {
    // An exact match on the stored lowercase address. Prisma's `mode: "insensitive"` compiles to
    // an unescaped ILIKE, where `_` and `%` in an address match other addresses.
    await db.user.updateMany({
      where: { email: email.toLowerCase(), emailUndeliverableAt: null },
      data: { emailUndeliverableAt: new Date(), emailUndeliverableReason: `${kind}:${reason}` },
    })
  },
})

// Every minute, from pg-boss, where the queue is configured:
if (env.SES_FEEDBACK_QUEUE_URL) {
  await boss.createQueue("ses-feedback")
  await boss.schedule("ses-feedback", "* * * * *")
  await boss.work("ses-feedback", () => sesFeedback.poll())
}
```

| Event | `kind` |
| --- | --- |
| A `Permanent` bounce | `hard-bounce` |
| A complaint | `complaint` |
| A `Transient` or `Undetermined` bounce | No call. The row still records it. |

`reason` is the bounce subtype, such as `NoEmail` or `OnAccountSuppressionList`, or the complaint's feedback type, such as `abuse`. Compare `email` with the user's address without regard to case: SES reports it as the receiving server wrote it.

With a store, the consumer finds the row by `providerMessageId` and sets `bounceType` and `bouncedAt`, or `complainedAt`. The row keeps its `sent` status, so `isDelivered` and dedupe keys behave as before. An email sent outside the delivery table, such as a sign-in link, still reaches the hook, without `delivery`.

`poll()` receives up to 10 messages at a time, and receives again while batches come back full, up to `maxBatches` (10). **The hook runs at least once per event, so keep it idempotent**:

- **A failed hook** leaves the message on the queue. It comes back after `visibilityTimeoutSeconds` (300) and runs the hook again, since the row is recorded only after every hook call for the event succeeds. In an event with two recipients, a failure for the second runs the first one's hook again.
- **A redelivered message** whose row already holds the event calls no hook. The hook still runs twice when the event has no row, when the process stops between the hook and the row update, or when the hook outlasts the visibility timeout.
- **A message that is not a bounce or a complaint**, or not valid JSON, is logged with its SQS message ID and deleted, so it never blocks the queue.

Logs carry the SQS message ID, the event type, and the name and `code` of a hook's error, never its message, which can quote an address. Each message body is an SES event, as raw message delivery sends it, or the same event inside an SNS envelope.

### Queue setup

1. The app's SES configuration set publishes events to an SNS topic.
2. One SQS queue per app subscribes to the topic with raw message delivery and a filter policy on the message body, so it receives only that app's bounces and complaints:

   ```json
   { "eventType": ["Bounce", "Complaint"], "mail": { "tags": { "ses:configuration-set": ["example-transactional"] } } }
   ```

3. A dead-letter queue takes a message received 10 times without a delete. A hook that keeps failing stops there, after about 50 minutes with the default visibility timeout. Check the dead-letter queue when the hook breaks.
4. The app's AWS user gets `sqs:ReceiveMessage`, `sqs:DeleteMessage`, `sqs:ChangeMessageVisibility` and `sqs:GetQueueAttributes` on the queue, and the app gets `SES_FEEDBACK_QUEUE_URL`.

Keep account-level SES suppression on for bounces and complaints. SES then stops sending to those addresses itself, and reports each suppressed send as a `Permanent` bounce with the subtype `OnAccountSuppressionList`.

### In the app

Add `emailUndeliverableAt DateTime?` and `emailUndeliverableReason String?` to the user, and clear both when the user changes their address. While `emailUndeliverableAt` is set, show a banner that asks for a different address. The SES account suppression list keeps an address that bounced, so saving the same address again flags the user again within a minute. For a complaint, also turn off every optional notification with `notifications.unsubscribeAll` from [`@underpin/notifications`](../notifications#undeliverable-recipients), and skip the flagged users in `notify` with its `isUndeliverable` option. Account emails, such as sign-in links, still go out: SES drops the ones to suppressed addresses.

## React Email

The mailer renders [React Email](https://react.email) templates:

```tsx
await mailer.send({
  to: { email: user.email, name: user.name },
  subject: "Welcome",
  react: <WelcomeEmail name={user.name} />,
})
```

A message with `react` is rendered to both the HTML and the plain-text part. A message with `html` or `text` passes through unchanged. When rendering throws, `send` throws an `EmailSendError` with the `invalid-message` code, and `trySend` resolves the same failure as a `rejected` result. The warning log names the render error's type but not its message, which can quote template data. Dry runs render too, so a broken template fails locally. `renderEmail(element)` returns the `{ html, text }` pair on its own, for previews and tests. The core `@underpin/email` entry never imports React.

### Templates

`EmailTemplate<Props>` types a React Email component with a static `emailType`, which names the template in the SES `type` tag, the delivery table and queued jobs. It may hold only letters, digits, `_` and `-`, because SES tag values allow nothing else. An optional `subject` function gives the subject for the props:

```tsx
import type { EmailTemplate } from "@underpin/email/react"

export const FirstSite: EmailTemplate<{ name: string }> = Object.assign(
  ({ name }: { name: string }) => <Layout>Welcome, {name}. Add your first site.</Layout>,
  { emailType: "first-site", subject: () => "Add your first site" },
)
```

A function declaration with `FirstSite.emailType = "first-site"` after it works too. `composeEmail(template, props)` returns `{ react, tags: { type }, subject }` for a message, with `subject` only when the template has one.

### Render options

`render` on `createReactMailer` applies to every template. `wrap` wraps each element before it renders, such as in a context provider that every template reads. `plainText` goes to [`html-to-text`](https://github.com/html-to-text/node-html-to-text), which builds the plain-text part. Its `selectors` come after the `react-email` defaults, so a selector here overrides the default for the same element:

```tsx
export const mailer = createReactMailer({
  transport,
  from: "Example <mail@example.com>",
  render: {
    wrap: element => <EmailOrigin value={env.APP_URL}>{element}</EmailOrigin>,
    plainText: {
      selectors: [
        { selector: "table.facts", format: "dataTable" },
        { selector: ".step-number", format: "inlineSurround", options: { suffix: ". " } },
      ],
    },
  },
})
```

`renderEmail(element, options)` takes the same options.

## Job queue

`@underpin/email/pg-boss` sends every email that is not an auth email through one [pg-boss](https://github.com/timgit/pg-boss) queue, one job per recipient. Install `pg-boss` 12 and `react`. The job stores the template's `emailType` and its props as JSON, renders the template when it runs, and sends through the delivery table, so a job that runs twice sends once:

```ts
import { createEmailQueue } from "@underpin/email/pg-boss"

export const emailQueue = createEmailQueue({
  templates: [FirstSite, NoTraffic, Receipt],
  delivery: emailDelivery,
  onSent: async email => {
    if (email.context?.reminderId) {
      await markReminderSent(email.context.reminderId)
    }
  },
  logger,
})

// At boot, after `boss.start()`: creates or updates the queue, then starts a worker.
await emailQueue.work(boss)

// Anywhere:
await emailQueue.enqueue(boss, FirstSite, { name: user.name }, {
  to: { email: user.email, name: user.name },
  occasion: user.id,
})
```

Each job resolves one of these, through the delivery table's statuses:

| Outcome | What the job does |
| --- | --- |
| `sent`, or `duplicate` of a sent row | Runs `onSent`, then completes |
| `retry` | Runs `onRetry`, then throws an `EmailRetryError`, so pg-boss runs it again. When the send threw, the error holds it as `cause` and adds its message. On the last attempt it runs `onFailed` instead, and pg-boss marks the job failed. |
| `failed` | Runs `onFailed`, then completes. A retry would fail the same way. |
| No queued email in the payload | Logs an error and completes. A retry would read the same payload. |
| `skipped`, or `duplicate` of a skipped row | Completes. Nothing was sent, including an email Chute took and skipped. |

`onSent` never runs for a failed or skipped email. When it throws, the job retries, and the next run resolves `duplicate` and calls `onSent` again, so keep it idempotent. A throw from `onFailed` is logged and never retries the job, so a refused email is never sent again. After the last attempt of a retryable failure, the delivery row stays `pending`. Query those rows for stuck emails.

**Logging.** The queue logs through `logger` (`console` by default) with `logger.error(message, details)`. Any logger that takes the message first and a record of details fits, and a cause sits under `err`, the key pino serializes:

| Message | When |
| --- | --- |
| `Email refused, not retrying` | The outcome is `failed`. |
| `Email retries exhausted` | The last attempt resolves `retry`. |
| `Email send threw, retrying` | An earlier attempt resolves `retry` with a `cause`, such as a notification channel that threw. A plain retry, such as a throttled send, logs nothing until its last attempt. |
| `Email job holds no queued email` | The payload is not a queued email. |
| `Email onFailed hook failed` | `onFailed` threw. |

The details hold `queue`, `type`, the error `code` and `err` when the outcome has them, never the recipient. So `onFailed` and `onRetry` are for side effects, not for logging. An app upgrading from 0.6 whose hooks still log these outcomes passes `logOutcomes: false` until it removes that logging, so each failure is logged once.

**One job per batch.** `work(boss)` fetches one job at a time with its metadata (`batchSize: 1`, `includeMetadata: true`), whatever options you pass. In pg-boss 12, a throw fails every job in a batch, so a retry for one email would send the others again and spend their retries. An app that calls `emailQueue.handler` from its own worker must keep the batch size at 1, and should pass jobs with `retryCount` and `retryLimit`, or call `emailQueue.handle(data, { isFinalAttempt })`, so `onFailed` runs on the last attempt.

**Dedupe keys.** `occasion` names what the email is about and which round of it, such as `${ad.id}-round-2`. The key is the template, the URI-encoded occasion and the address in lower case (`ad-approved:ad_1-round-2:owner@example.net`), so a rerun of the same round sends nobody a second copy, and a new round sends again. A key without a round blocks every later email of that kind for good. Pass `dedupeKey` in place of `occasion` to keep keys an app already stores. An app whose stored keys follow another format passes `formatDedupeKey`, which builds the key from `{ type, occasion, to, email }`:

```ts
createEmailQueue({
  templates,
  delivery: emailDelivery,
  formatDedupeKey: ({ type, occasion, email }) => `${type}-${occasion}-${email.toLowerCase()}`,
})
```

Changing the format for a live queue changes every key, so an email already sent under the old key sends again.

**Retries.** The queue's retry options (`emailQueue.retryOptions`) default to six retries a minute apart and doubling, with each run expiring after 15 minutes. pg-boss jitters each wait between half and all of its nominal length, so the retries span 63 to 126 minutes. The shortest span must exceed the delivery helper's `staleAfterMs`, or a row a crashed worker left `sending` uses up every retry. `createEmailQueue` raises the delay to fit a longer `retry.staleAfterMs`, and throws a `RangeError` for a `retry.retryDelay` that is too short. `emailQueue.retryWindow.maxLifetimeMs` is the longest a job can live (231 minutes with the defaults). A claim that waits for an email's outcome, such as a "notified" flag, must outlast it.

**Topics.** Pass `topic` to `enqueue` or `createJob` for an email a reader can turn off, and the job carries it to the message it sends, for a transport that checks it, such as [Chute](#chute). A `send` hook gets it on the content and may set its own, as a notification router does with the reader's category.

**Payload changes.** Jobs an older release queued may still run after a deploy. Give a new payload format a new queue `name`, such as `email.send.v2`, and keep the old worker until its queue drains. A job whose template the running release does not know throws, so it retries until a release that knows it picks it up.

**Queue settings and tracing.** `queue` passes pg-boss queue settings, such as `heartbeatSeconds`, to `createQueue` and `updateQueue` next to the retry options. It leaves out the retry options, which `retry` sets, and `retryDelayMax`, which would cut the retry window short. `createEmailQueue` throws a `RangeError` for a `retentionSeconds` no longer than the longest retry window, because pg-boss would delete a job waiting for its next retry before `onFailed` ran. `updateQueue` only changes the settings it receives, so a setting removed from `queue` later keeps its old value on the queue. Clear it with a direct `boss.updateQueue` call, such as `{ heartbeatSeconds: null }`. `wrapRun` wraps each run `work` starts, so an app can open a span and report a throw. Call `run` once and rethrow what it throws, since a throw retries the job:

```ts
createEmailQueue({
  templates,
  delivery: emailDelivery,
  queue: { heartbeatSeconds: 30 },
  wrapRun: (run, { queue, jobId, type, attempt, isFinalAttempt }) =>
    tracer.startActiveSpan(`job ${queue}`, async span => {
      try {
        await run()
      } catch (error) {
        reportError(error, { jobId, type, attempt })
        throw error
      } finally {
        span.end()
      }
    }),
})
```

**Enqueue-only processes.** `createEmailQueueClient({ templates, name, retry, formatDedupeKey })` takes the same options without `delivery` and returns `name`, `retryOptions`, `retryWindow`, `createJob` and `enqueue`. Use it in a process that queues email but runs no worker, such as an API package that must not import the mailer. The client and the worker must share these options: `enqueue` sends each job with the client's retry options, and a different `formatDedupeKey` builds different keys. Keep them in one object both import:

```ts
// In a package both the API and the worker import.
export const emailQueueOptions = {
  templates: [AdReminder, Receipt],
  retry: { staleAfterMs: 10 * 60 * 1000 },
  formatDedupeKey: ({ type, occasion, email }) => `${type}-${occasion}-${email.toLowerCase()}`,
} satisfies EmailQueueClientOptions

// API process
export const emailQueueClient = createEmailQueueClient(emailQueueOptions)

// Worker
export const emailQueue = createEmailQueue({ ...emailQueueOptions, delivery: emailDelivery })
```

**Other sends.** `send(email, content)` sends a job another way and returns `undefined` to use `delivery`. `content` is the rendered message without `to`. `@underpin/notifications/pg-boss` builds this hook for emails a reader can turn off (see [With the email queue](../notifications#with-the-email-queue)). An app that wraps pg-boss in its own job registry calls `emailQueue.createJob(template, props, options)` for the payload, `emailQueue.handle(job.data)` in its handler, and passes `emailQueue.retryOptions` to its queue.

## Errors

`EmailSendError` carries the failure's `status` (`rejected` or `ambiguous`), a transport error `code`, a `message` and, when available, the `httpStatusCode` and a recognized SES `providerCode`. Its `result` property holds the full failed result. Recipients and bodies never reach the error, so it is safe to log.

```ts
try {
  await mailer.send(email)
} catch (error) {
  if (error instanceof EmailSendError && error.status === "ambiguous") {
    // SES may have sent the email. Do not resend it automatically.
  }
  throw error
}
```

Both `send` and `trySend` log a failed send with `logger.warn`, using the same safe fields. With `dryRun` set, they log the full message with `logger.info` instead of calling the transport. The logger defaults to `console`. Any object whose `info` and `warn` take the message first and a record of details works.

## Mailpit

[Mailpit](https://mailpit.axllent.org) catches email in development. `createMailpitTransport` posts each email to its [send API](https://mailpit.axllent.org/docs/api-v1/) (`POST /api/v1/send`), so no SMTP setup is needed:

```ts
import { createMailpitTransport, createSesTransport } from "@underpin/email"

const transport = env.MAILPIT_URL
  ? createMailpitTransport({ url: env.MAILPIT_URL })
  : createSesTransport()
```

Headers pass through. Tags go into the `X-SES-MESSAGE-TAGS` header, which SES reads in raw and SMTP email, so Mailpit shows them. When Mailpit is not running or does not answer within 10 seconds (`timeoutMs`), the send resolves `ambiguous` with the `send-unconfirmed` code and a message naming the URL. A `400` from Mailpit resolves `rejected` with the `invalid-message` code.

## Chute

Chute is a self-hosted email service that stores each email, sends it through SES, records its events and keeps each reader's topic choices. `@underpin/email/chute` holds everything Chute-specific, so an app that never uses Chute never loads it. `createChute` takes the workspace once and gives the transport for the mailer and the client for a settings page:

```ts
import { createChute } from "@underpin/email/chute"
import { createReactMailer } from "@underpin/email/react"

const chute = createChute({
  url: env.CHUTE_URL,
  apiKey: env.CHUTE_API_KEY,
  workspace: "example",
})

export const mailer = createReactMailer({
  transport: chute.transport,
  from: "Example <mail@example.com>",
})
```

The key needs the `send` scope for the transport and the `contacts` scope for the client. `createChuteTransport` and `createChuteClient` take the same options for an app that needs only one. `createChuteTransport` is still exported from `@underpin/email` too.

### Sending

The transport hands each email to Chute's send route (`POST /v1/workspaces/{workspace}/emails`).

Chute answers before SES sees the email, so `accepted` means Chute stored it and `messageId` is Chute's message id. An email Chute skips is `accepted` too, as a send to an address on SES's own suppression list is, and its `skipReason` says why: `suppressed`, `unsubscribed` from the topic, or `unknown` for a reason Chute did not name or this package does not know. `createEmailDelivery` records it as a `skipped` row with that reason, and the [job queue](#job-queue) does not run `onSent` for it. Chute's own retries, bounces and complaints show in Chute, not in the result.

A timeout (5 seconds per attempt, `timeoutMs`), a network error, a `429` or a `5xx` is tried again after 1, 3 and 6 seconds (`delaysMs`). Every attempt carries the same dedupe key: the message's `dedupeKey`, or a key the transport makes for that one send. Chute stores one email per key and answers a repeated key with the first email, so these retries never store a second copy. A later send of the same email, from `sendWithRetry` or a job queue, is stored once only when it passes the same `dedupeKey`. `createEmailDelivery` passes the row's `dedupeKey`, so its sends and the queue's retries keep one copy. When the retries run out, a `429` resolves `rejected` with the `throttled` code and anything else `ambiguous` with `send-unconfirmed`, so the mailer's `send` throws and `trySend` resolves the failure.

| Chute answers | Result |
| --- | --- |
| `202` with the message | `accepted` (with `skipReason` when Chute skipped it), or `rejected` with `ses-rejected` when the message is already `failed` |
| `400` or `413` | `rejected` with `invalid-message` |
| `401`, `403` or `404` | `rejected` with `ses-rejected` and `providerCode` `chute-401`, `chute-403` or `chute-404`. Not retryable: check the key, its scope, the workspace and the sender's domain |
| `422` | `rejected` with `address-rejected`, `providerCode` `ADDRESS_REJECTED`, a `rejectReason` and the `messageId` of the `failed` message Chute stored. Not retryable: Chute refuses the address on every send |

Chute answers `422` when the recipient's address fails its checks. `rejectReason` says why: `invalid_format` for an address no mail server accepts, `no_mail_host` for a domain without a mail server, `disposable` for a throwaway email domain, `blocked` for an address or domain blocked in Chute, or `unknown` for a reason Chute did not name or this package does not know. The mailer logs the reason and the message id with the failure, and `createEmailDelivery` marks the row `failed`, so a job queue completes the job and never sends it again.

An email a reader can turn off names its topic in `topic`, such as `reports`. Chute then skips it for a reader who left the topic, adds its own one-click `List-Unsubscribe` headers and fills `{{unsubscribe_url}}` in the bodies with the link to its unsubscribe page. The topic must exist in the Chute workspace, which needs a public domain for the link, or Chute answers `400` and the send resolves `invalid-message`. The SES and Mailpit transports ignore `topic`.

Chute's send takes one To recipient, at most one reply-to, and no Cc, Bcc or custom headers. The transport refuses any other email with `invalid-message` before it makes a request. The one exception is a topic email's `List-Unsubscribe` and `List-Unsubscribe-Post` headers, such as `@underpin/notifications` adds: the transport leaves them out, since Chute writes its own. Tags have no field in Chute and are left out.

### Topic choices

The client reads and writes a reader's topic choices, so an app's settings page keeps its toggles while Chute stores them:

```ts
const preferences = await chute.getPreferences(user.email)
// { "weekly-report": true, "product-updates": false }

await chute.setPreference(user.email, "weekly-report", false)

const link = await chute.getPreferencesUrl(user.email)
```

- **`getPreferences(email)`** resolves whether the reader gets each topic's emails, keyed by topic key. A reader Chute has no contact for gets each topic's default, and the read creates no contact.
- **`setPreference(email, topic, subscribed)`** turns one topic on or off and resolves every topic's choice after the change.
- **`getPreferencesUrl(email)`** resolves the reader's link to Chute's preferences page. The link never expires, and the same reader always gets the same link.
- **`deleteContact(email)`** deletes the reader's contact, with its consent and topic choices, such as when the reader deletes their account. It resolves `true` when Chute deleted a contact and `false` when Chute answered that it has none for the address. Chute answers the same `404` status for a workspace the key cannot reach, so any other `404` throws a `ChuteError`. The emails sent to the reader stay in Chute's log.

### Signups

`subscribe` signs a reader up to topics from a signup form, after Chute's address checks:

```ts
const { result } = await chute.subscribe({
  email,
  topics: ["newsletter"],
  source: "footer",
  ipAddress,
  userAgent,
  pageUrl,
})
```

It also takes `firstName`, `lastName` and `properties`. Pass `ipAddress` as one address, such as `getClientIp(request.headers)` from `@underpin/utils`, never the raw `x-forwarded-for` header: its first entry is whatever the visitor sent. So that Chute never refuses a signup over its evidence, `subscribe` cuts the user agent to 1000 characters and names to 200, and leaves out an IP address or page URL that is not valid, and a blank name. Chute sends a confirmation email first unless the call passes `doubleOptIn: false`, which subscribes the reader at once. `result` is one of:

| `result` | Meaning |
| --- | --- |
| `pending_confirmation` | Chute sent the confirmation email. `messageId` is its id, or `null` when the address is over its email limit. |
| `subscribed` | The reader is subscribed, with no confirmation. |
| `already_subscribed` | The reader was already subscribed. Nothing changed. |
| `suppressed` | Chute never emails this address, so `contact` is `null`. |

`contact` holds Chute's contact for the other three results.

### Errors

Each call makes one attempt within `timeoutMs`, with no retries, and throws when it fails, so a page can show the failure and let the reader try again:

| Error | When |
| --- | --- |
| `ChuteAddressRejectedError` | `subscribe` got an address that failed Chute's checks. `reason` holds the same reasons as a send's `rejectReason`: `invalid_format`, `no_mail_host`, `disposable`, `blocked` or `unknown`. |
| `ChuteResubscribeError` | The reader complained or unsubscribed from everything. Only the reader can subscribe again, from the preferences page, so show the link from `getPreferencesUrl`. |
| `ChuteError` | Anything else: a timeout, a network error, a refused key, a rate limit (`429`), an unknown topic, a workspace without a sender or public domain, a server error or an answer without the expected shape. `status` holds the HTTP status when Chute answered. |

Both other errors extend `ChuteError`. No message quotes Chute's own, which may contain the reader's address.

## Transport

`createSesTransport().send` is the low-level primitive the mailer builds on. It takes a full message, including `from`, and resolves an `accepted`, `rejected` or `ambiguous` result without throwing. Use it directly only when an app needs no React, sender defaults or dry runs.

[SES SendEmail API](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html)

## Adopting in an app

1. Add the `EmailDelivery` model from [Prisma store](#prisma-store) and run a migration.
2. Set `AWS_REGION`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` in production, and `MAILPIT_URL` in development.
3. Create one React mailer (`createReactMailer`) on `createSesTransport()` in production and `createMailpitTransport()` elsewhere, and one `createEmailDelivery` on `createPrismaEmailDeliveryStore(db.emailDelivery)`.
4. Give each template a static `emailType`, list the queued ones in `createEmailQueue`, call `emailQueue.work(boss)` at boot, and replace each direct send with `emailQueue.enqueue`.
5. Send auth emails inline with `sendWithRetry`.
6. Schedule `emailDelivery.prune()` daily.
7. Poll the [bounce and complaint queue](#bounces-and-complaints) every minute.

For emails a reader can turn off, add [`@underpin/notifications`](../notifications) on top.
