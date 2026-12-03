import type { Address, Addresses } from "./address.js"
import type { EmailErrorDetails } from "./index.js"
import { DAY_MS } from "./internal.js"
import { getInvalidAddressFailure, isRetryable, type MailerSendResult } from "./mailer.js"

export type EmailDeliveryStatus = "pending" | "sending" | "sent" | "failed" | "skipped"

// One row of the app's delivery table: one email per `dedupeKey`, ever.
export interface EmailDeliveryRecord {
  id: string
  type: string
  dedupeKey: string
  recipient: string
  status: EmailDeliveryStatus
  reason: string | null
  providerMessageId: string | null
  attempts: number
  error: string | null
  createdAt: Date
  updatedAt: Date
  sentAt: Date | null
  // What SES reported after accepting the email. Unset when the table has no such columns.
  // `bounceType` is `Permanent`, `Transient` or `Undetermined`.
  bounceType?: string | null
  bouncedAt?: Date | null
  complainedAt?: Date | null
}

export interface EmailDeliveryCreate {
  type: string
  dedupeKey: string
  recipient: string
  status: "pending" | "skipped"
  reason: string | null
  createdAt: Date
  updatedAt: Date
}

export type EmailDeliveryUpdate = Partial<
  Pick<
    EmailDeliveryRecord,
    | "status"
    | "reason"
    | "providerMessageId"
    | "attempts"
    | "error"
    | "updatedAt"
    | "sentAt"
    | "bounceType"
    | "bouncedAt"
    | "complainedAt"
  >
>

// The row version an update is conditioned on. Every change bumps `attempts` or moves `status`.
export interface EmailDeliveryVersion {
  status: EmailDeliveryStatus
  attempts: number
}

export interface EmailDeliveryPruneFilter {
  createdBefore: Date
  statuses: readonly EmailDeliveryStatus[]
}

// The app implements this over its own table, or uses the Prisma one from `@underpin/email/prisma`.
export interface EmailDeliveryStore {
  // Inserts the row and resolves it, or resolves `undefined` when a row with the same
  // `dedupeKey` exists. The insert must be atomic on `dedupeKey`, such as a unique index.
  create(data: EmailDeliveryCreate): Promise<EmailDeliveryRecord | undefined>
  find(dedupeKey: string): Promise<EmailDeliveryRecord | undefined>
  // Applies `data` only when the row still has the `expected` status and attempts, and resolves
  // whether it did. Two workers racing for one row cannot both win.
  update(id: string, expected: EmailDeliveryVersion, data: EmailDeliveryUpdate): Promise<boolean>
  // Deletes the rows created before `createdBefore` whose status is one of `statuses`, and
  // resolves how many it deleted.
  prune(filter: EmailDeliveryPruneFilter): Promise<number>
  // Finds the row SES accepted with this message ID. The SES feedback consumer needs it.
  findByProviderMessageId?(providerMessageId: string): Promise<EmailDeliveryRecord | undefined>
}

// A delivery store with the method the SES feedback consumer needs, such as the Prisma one.
export interface EmailDeliveryFeedbackStore extends EmailDeliveryStore {
  findByProviderMessageId(providerMessageId: string): Promise<EmailDeliveryRecord | undefined>
}

// Any mailer works: `createReactMailer` or a wrapper around it.
export interface EmailDeliveryMailer<Message> {
  trySend(message: Message): Promise<MailerSendResult>
}

export interface EmailDeliveryKey {
  // The kind of email, such as `first-site`. Stored for queries and pruning by kind.
  type: string
  // Names one email for good, such as `first-site-${user.id}`. Once the email is sent or skipped,
  // a send with the same key never sends again.
  dedupeKey: string
}

export interface EmailDeliverySkip extends EmailDeliveryKey {
  to: Addresses
  reason: string
}

export type EmailDeliveryResult =
  // The transport accepted the email.
  | { status: "sent"; delivery: EmailDeliveryRecord }
  // The caller skipped the email, or the mailer runs with `dryRun`. `reason` says which.
  | { status: "skipped"; delivery: EmailDeliveryRecord }
  // An earlier call with the same key already sent or skipped the email.
  | { status: "duplicate"; delivery: EmailDeliveryRecord }
  // The transport refused the email for good, and the row is `failed`. A later `send` with the
  // same key tries again. Without `delivery`, the message was invalid and no row was written.
  | { status: "failed"; delivery?: EmailDeliveryRecord; error: EmailErrorDetails }
  // Run the job again later. Either the send failed with a retryable error, which `error` holds
  // and the row records, or another call is sending the same email right now.
  | { status: "retry"; delivery?: EmailDeliveryRecord; error?: EmailErrorDetails }

// What a send resolved, from `createEmailDelivery` or from a wrapper such as a notification
// channel. `delivery` holds the row's status when the delivery table answered.
export interface EmailSendOutcome {
  status: EmailDeliveryResult["status"]
  error?: { code: string }
  delivery?: Pick<EmailDeliveryRecord, "status">
  // What a wrapper caught when the send threw.
  cause?: unknown
}

// Whether the email went out, in this call or an earlier one with the same key. A `duplicate`
// alone is not enough: the earlier row may be a skip, which sent nothing. Run a side effect that
// needs the email, such as marking a reminder as sent, only when this returns `true`.
export function isDelivered({ status, delivery }: EmailSendOutcome): boolean {
  return status === "sent" || (status === "duplicate" && delivery?.status === "sent")
}

export interface EmailDeliveryOptions<Message> {
  mailer: EmailDeliveryMailer<Message>
  store: EmailDeliveryStore
  // A row left in `sending` this long is taken over, because its worker most likely died.
  // Defaults to 10 minutes. Keep it longer than the slowest send.
  staleAfterMs?: number
  now?: () => Date
}

export interface EmailPruneOptions {
  // Defaults to 30 days. At least 1.
  olderThanDays?: number
}

export interface EmailDelivery<Message> {
  // Sends the email once per `dedupeKey`. Never throws for a failed send: check for
  // `status: "retry"` and throw from the job so the queue runs it again.
  send(message: Message, key: EmailDeliveryKey): Promise<EmailDeliveryResult>
  // Records that the email was not sent, such as for a disabled preference, so a later send
  // with the same key resolves as a duplicate.
  skip(input: EmailDeliverySkip): Promise<EmailDeliveryResult>
  // Deletes the `sent`, `skipped` and `failed` rows older than the window. A key whose row is gone
  // can send again. Throws a `RangeError` for a window shorter than 1 day.
  prune(options?: EmailPruneOptions): Promise<number>
}

const DEFAULT_STALE_AFTER_MS = 10 * 60 * 1000

const DEFAULT_PRUNE_DAYS = 30

// A key whose row has one of these never sends again. A `failed` row can, after a fix.
const HANDLED_STATUSES = new Set<EmailDeliveryStatus>(["sent", "skipped"])

// Rows no call is working on. `pending` and `sending` rows stay, so pruning never frees a key
// that a queue may still retry.
const PRUNABLE_STATUSES: readonly EmailDeliveryStatus[] = ["sent", "skipped", "failed"]

const MIN_PRUNE_DAYS = 1

// Only the email part is stored, so a display name never reaches the table. Resolves `undefined`
// for an entry that is not an address, which the types forbid but untyped data can hold.
function formatRecipient(to: Addresses): string | undefined {
  const addresses: readonly (Address | null | undefined)[] = Array.isArray(to) ? to : [to]
  const emails = addresses.map(address => (typeof address === "string" ? address : address?.email))

  if (!emails.length || !emails.every(email => typeof email === "string")) {
    return
  }

  return emails.join(", ")
}

function getInvalidRecipientResult(): EmailDeliveryResult {
  return { status: "failed", error: getInvalidAddressFailure().error }
}

// Records sends in the app's delivery table, so a retried or repeated job sends each email once.
export function createEmailDelivery<Message extends { to: Addresses }>({
  mailer,
  store,
  staleAfterMs = DEFAULT_STALE_AFTER_MS,
  now = () => new Date(),
}: EmailDeliveryOptions<Message>): EmailDelivery<Message> {
  // Creates the row, or reads the one an earlier call created. Two passes at most: a row
  // pruned between the insert and the read is created again.
  async function createOrFind(
    data: EmailDeliveryCreate,
  ): Promise<{ created: boolean; delivery?: EmailDeliveryRecord }> {
    for (let pass = 0; pass < 2; pass++) {
      const created = await store.create(data)

      if (created) {
        return { created: true, delivery: created }
      }

      const existing = await store.find(data.dedupeKey)

      if (existing) {
        return { created: false, delivery: existing }
      }
    }

    return { created: false }
  }

  // Moves a row to `sending`, unless another call holds it or already finished it.
  async function claimRow(
    delivery: EmailDeliveryRecord,
    created: boolean,
    date: Date,
  ): Promise<{ claimed: EmailDeliveryRecord } | { result: EmailDeliveryResult }> {
    if (!created && HANDLED_STATUSES.has(delivery.status)) {
      return { result: { status: "duplicate", delivery } }
    }

    const isFresh = date.getTime() - delivery.updatedAt.getTime() < staleAfterMs

    if (delivery.status === "sending" && isFresh) {
      return { result: { status: "retry", delivery } }
    }

    const claimed = { ...delivery, status: "sending" as const, attempts: delivery.attempts + 1 }
    const isClaimed = await store.update(
      delivery.id,
      { status: delivery.status, attempts: delivery.attempts },
      { status: claimed.status, attempts: claimed.attempts, updatedAt: date },
    )

    if (!isClaimed) {
      return { result: { status: "retry", delivery } }
    }

    return { claimed: { ...claimed, updatedAt: date } }
  }

  // Writes the send's outcome to the claimed row. A row taken over since keeps the newer state.
  async function finish(
    claimed: EmailDeliveryRecord,
    data: EmailDeliveryUpdate,
  ): Promise<EmailDeliveryRecord> {
    const delivery = { ...claimed, ...data, updatedAt: now() }
    const { status, reason, providerMessageId, error, sentAt, updatedAt } = delivery

    const version = { status: claimed.status, attempts: claimed.attempts }
    await store.update(claimed.id, version, {
      status,
      reason,
      providerMessageId,
      error,
      sentAt,
      updatedAt,
    })

    return delivery
  }

  async function record(
    claimed: EmailDeliveryRecord,
    result: MailerSendResult,
  ): Promise<EmailDeliveryResult> {
    // A transport that checks subscriptions took the email and will never send it, so the row
    // ends skipped with the transport's reason, and `onSent` does not run.
    if (result.status === "accepted" && result.skipReason) {
      const delivery = await finish(claimed, {
        status: "skipped",
        reason: result.skipReason,
        providerMessageId: result.messageId,
        error: null,
      })

      return { status: "skipped", delivery }
    }

    if (result.status === "accepted") {
      const delivery = await finish(claimed, {
        status: "sent",
        providerMessageId: result.messageId,
        error: null,
        sentAt: now(),
      })

      return { status: "sent", delivery }
    }

    if (result.status === "skipped") {
      const delivery = await finish(claimed, { status: "skipped", reason: "dry-run" })

      return { status: "skipped", delivery }
    }

    const { error } = result

    // A retryable failure puts the row back to `pending`, so the queue's next run claims it.
    if (isRetryable(result)) {
      const delivery = await finish(claimed, { status: "pending", error: error.code })

      return { status: "retry", delivery, error }
    }

    const delivery = await finish(claimed, { status: "failed", error: error.code })

    return { status: "failed", delivery, error }
  }

  async function send(message: Message, key: EmailDeliveryKey): Promise<EmailDeliveryResult> {
    const date = now()
    const recipient = formatRecipient(message.to)

    if (recipient === undefined) {
      return getInvalidRecipientResult()
    }

    const { created, delivery } = await createOrFind({
      ...key,
      recipient,
      status: "pending",
      reason: null,
      createdAt: date,
      updatedAt: date,
    })

    if (!delivery) {
      return { status: "retry" }
    }

    const claim = await claimRow(delivery, created, date)

    if ("result" in claim) {
      return claim.result
    }

    const { claimed } = claim

    let result: MailerSendResult

    try {
      // The row's key travels with the email, so a transport that stores emails, such as Chute,
      // keeps one copy across this table's retries too.
      result = await mailer.trySend({ ...message, dedupeKey: key.dedupeKey })
    } catch (error) {
      // An unexpected throw, such as a bug in a template wrapper, releases the row for a retry.
      await finish(claimed, { status: "pending" })
      throw error
    }

    return await record(claimed, result)
  }

  async function skip({ to, reason, ...key }: EmailDeliverySkip): Promise<EmailDeliveryResult> {
    const date = now()
    const recipient = formatRecipient(to)

    if (recipient === undefined) {
      return getInvalidRecipientResult()
    }

    const { created, delivery } = await createOrFind({
      ...key,
      recipient,
      status: "skipped",
      reason,
      createdAt: date,
      updatedAt: date,
    })

    if (!delivery) {
      return { status: "retry" }
    }

    if (created || HANDLED_STATUSES.has(delivery.status)) {
      return { status: created ? "skipped" : "duplicate", delivery }
    }

    if (delivery.status === "sending") {
      return { status: "retry", delivery }
    }

    // A `pending` or `failed` row that was never sent becomes the skip.
    const { status, attempts } = delivery
    const isSkipped = await store.update(
      delivery.id,
      { status, attempts },
      { status: "skipped", reason, updatedAt: date },
    )

    if (!isSkipped) {
      return { status: "retry", delivery }
    }

    return {
      status: "skipped",
      delivery: { ...delivery, status: "skipped", reason, updatedAt: date },
    }
  }

  async function prune({ olderThanDays = DEFAULT_PRUNE_DAYS }: EmailPruneOptions = {}) {
    if (Number.isNaN(olderThanDays) || olderThanDays < MIN_PRUNE_DAYS) {
      throw new RangeError(`Prune rows at least ${MIN_PRUNE_DAYS} day old.`)
    }

    return await store.prune({
      createdBefore: new Date(now().getTime() - olderThanDays * DAY_MS),
      statuses: PRUNABLE_STATUSES,
    })
  }

  return { send, skip, prune }
}
