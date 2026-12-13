import type { Address, Addresses } from "./address.js"
import type { EmailErrorDetails } from "./index.js"
import { DAY_MS } from "./internal.js"
import { getInvalidAddressFailure, isRetryable, type MailerSendResult } from "./mailer.js"

export type EmailDeliveryStatus = "pending" | "sending" | "sent" | "failed" | "skipped"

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
    "status" | "reason" | "providerMessageId" | "attempts" | "error" | "updatedAt" | "sentAt"
  >
>

// Each change advances `attempts` or changes `status`.
export interface EmailDeliveryVersion {
  status: EmailDeliveryStatus
  attempts: number
}

export interface EmailDeliveryPruneFilter {
  createdBefore: Date
  statuses: readonly EmailDeliveryStatus[]
}

// Implement this store or use `@underpin/email/prisma`.
export interface EmailDeliveryStore {
  // Insert atomically by `dedupeKey`. Return `undefined` if the key already exists.
  create(data: EmailDeliveryCreate): Promise<EmailDeliveryRecord | undefined>
  find(dedupeKey: string): Promise<EmailDeliveryRecord | undefined>
  // Atomically check `status` and `attempts`. Return true only if the update applied.
  update(id: string, expected: EmailDeliveryVersion, data: EmailDeliveryUpdate): Promise<boolean>
  // Delete only rows matching both filters and return the count.
  prune(filter: EmailDeliveryPruneFilter): Promise<number>
}

export interface EmailDeliveryMailer<Message> {
  trySend(message: Message): Promise<MailerSendResult>
}

export interface EmailDeliveryKey {
  // Email type for queries, such as `first-site`.
  type: string
  // A sent or skipped row blocks the same key (such as `first-site-${user.id}`) until pruning.
  dedupeKey: string
}

export interface EmailDeliverySkip extends EmailDeliveryKey {
  to: Addresses
  reason: string
}

export type EmailDeliveryResult =
  // The transport accepted the email for sending.
  | { status: "sent"; delivery: EmailDeliveryRecord }
  // The row's `reason` records a caller skip, dry run or transport skip.
  | { status: "skipped"; delivery: EmailDeliveryRecord }
  // An earlier call sent or skipped the email for this key.
  | { status: "duplicate"; delivery: EmailDeliveryRecord }
  // A later send can retry a failed row. A missing recipient email leaves no row.
  | { status: "failed"; delivery?: EmailDeliveryRecord; error: EmailErrorDetails }
  // A retryable failure includes `error`. Another worker may also hold the row.
  | { status: "retry"; delivery?: EmailDeliveryRecord; error?: EmailErrorDetails }

// Delivery helpers and notification wrappers share this result.
export interface EmailSendOutcome {
  status: EmailDeliveryResult["status"]
  error?: { code: string }
  delivery?: Pick<EmailDeliveryRecord, "status">
  // The exception a wrapper caught while sending.
  cause?: unknown
}

// Use before marking a reminder sent. A duplicate counts only if the original row was sent.
export function isDelivered({ status, delivery }: EmailSendOutcome): boolean {
  return status === "sent" || (status === "duplicate" && delivery?.status === "sent")
}

export interface EmailDeliveryOptions<Message> {
  mailer: EmailDeliveryMailer<Message>
  store: EmailDeliveryStore
  // Workers reclaim stale sends after 10 minutes by default. Allow for the slowest send.
  staleAfterMs?: number
  now?: () => Date
}

export interface EmailPruneOptions {
  // Defaults to 30 days. Minimum 1 day.
  olderThanDays?: number
}

export interface EmailDelivery<Message> {
  // Send failures return a result. Throw from the job on `retry` so the queue runs it again.
  send(message: Message, key: EmailDeliveryKey): Promise<EmailDeliveryResult>
  // Record a skip so later sends with this key count as duplicates.
  skip(input: EmailDeliverySkip): Promise<EmailDeliveryResult>
  // Frees keys for old sent, skipped and failed rows. Throws `RangeError` below one day.
  prune(options?: EmailPruneOptions): Promise<number>
}

const DEFAULT_STALE_AFTER_MS = 10 * 60 * 1000

const DEFAULT_PRUNE_DAYS = 30

const HANDLED_STATUSES = new Set<EmailDeliveryStatus>(["sent", "skipped"])

// Keep pending and sending rows because the queue can still retry them.
const PRUNABLE_STATUSES: readonly EmailDeliveryStatus[] = ["sent", "skipped", "failed"]

const MIN_PRUNE_DAYS = 1

// Store only the email part of named addresses.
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

// Use the delivery table to deduplicate jobs by key. Ambiguous sends can still deliver twice.
export function createEmailDelivery<Message extends { to: Addresses }>({
  mailer,
  store,
  staleAfterMs = DEFAULT_STALE_AFTER_MS,
  now = () => new Date(),
}: EmailDeliveryOptions<Message>): EmailDelivery<Message> {
  // Retry once if pruning removed the row between the insert and the read.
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

  // The version check protects a newer worker's claim if this one expired.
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
      // Reuse the row's key so Chute also deduplicates retries.
      result = await mailer.trySend({ ...message, dedupeKey: key.dedupeKey })
    } catch (error) {
      // Release the claim before rethrowing so a retry can run immediately.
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
