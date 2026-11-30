---
"@underpin/email": minor
---

Move more of the queue wiring into `@underpin/email/pg-boss`:

- **Default logging.** The queue logs a refusal (`Email refused, not retrying`), exhausted retries (`Email retries exhausted`) and a retry that carries a cause (`Email send threw, retrying`) with `queue`, `type`, `code` and `err`. When you upgrade, drop the logging from your `onFailed` and `onRetry` hooks, or each failure is logged twice. Pass `logOutcomes: false` to keep your own logging until then.
- **`createEmailQueueClient`** builds and enqueues jobs without a delivery, for a process that queues email but runs no worker.
- **`formatDedupeKey`** builds the key from an `occasion` in an app's own format. The default key is unchanged.
- **`getTemplate(type)`** on the client and the queue, and a **`readPayload`** option that upgrades an older job's data before the queue checks it.
- **`queue`** passes pg-boss queue settings such as `heartbeatSeconds` to `createQueue` and `updateQueue`. The retry options still win, and a `retentionSeconds` no longer than the longest retry window throws a `RangeError`.
- **`wrapRun`** wraps each run `work` starts, with the job's ID, type, attempt and whether it is the last, so an app can trace it and report a throw.
- **`HtmlEmail`, `TextEmail` and `EmailEnvelope`** are exported, so a `createNotifications` result can be exported without an annotation (TS4023).

`MailerLogger` and `EmailQueueLogger` now type their details as `Record<string, unknown>`, so a logger that takes the message first and a record of details fits without an adapter. Every logger that fit before still fits. One log changed: a throw from `onFailed` is logged under `err` instead of `error`, the key pino serializes. An adapter that read `details.error` reads `details.err` now. The details are log output, not an API, so this ships in a minor.
