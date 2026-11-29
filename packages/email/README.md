# @underpin/email

Send rendered email through Amazon Simple Email Service (SES) v2 from a server.

## Setup

An app needs one mailer, created once and reused across sends:

```ts
import { createMailer, createSesTransport } from "@underpin/email"

export const mailer = createMailer({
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

Each recipient field (`to`, `cc`, `bcc`, and `replyTo`) accepts one address or an array. Supply `html`, `text`, or both. Use `tags` for SES message tags and `headers` for custom headers with string values. A message can set its own `replyTo` to override the default.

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
| `ses-rejected`, `invalid-message`, `credentials-unavailable`, `region-unavailable` | No |

A retry after an `ambiguous` result can deliver a duplicate. Retry those only where a duplicate is acceptable, and use a message tag to match the send with SES events if the response is lost.

## React Email

`@underpin/email/react` renders [React Email](https://react.email) templates. Install `react` and `react-email` (6.0 or later) next to the package, then create the mailer from this entry:

```tsx
import { createSesTransport } from "@underpin/email"
import { createReactMailer } from "@underpin/email/react"

export const mailer = createReactMailer({
  transport: createSesTransport(),
  from: { email: "mail@example.com", name: "Example" },
  dryRun: process.env.NODE_ENV !== "production",
})

await mailer.send({
  to: { email: user.email, name: user.name },
  subject: "Welcome",
  react: <WelcomeEmail name={user.name} />,
})
```

A message with `react` is rendered to both the HTML and the plain-text part. A message with `html` or `text` passes through unchanged. When rendering throws, `send` throws an `EmailSendError` with the `invalid-message` code, and `trySend` resolves the same failure as a `rejected` result. The warning log names the render error's type but not its message, which can quote template data. Dry runs render too, so a broken template fails locally. `renderEmail(element)` returns the `{ html, text }` pair on its own, for previews and tests. The core `@underpin/email` entry never imports React.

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

Both `send` and `trySend` log a failed send with `logger.warn`, using the same safe fields. With `dryRun` set, they log the full message with `logger.info` instead of calling the transport. The logger defaults to `console`, and any object with `info` and `warn` methods works.

## Transport

`createSesTransport().send` is the low-level primitive the mailer builds on. It takes a full message, including `from`, and resolves an `accepted`, `rejected` or `ambiguous` result without throwing. Use it directly only when an app needs no sender defaults or dry runs.

[SES SendEmail API](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html)
