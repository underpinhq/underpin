import {
  DeleteMessageBatchCommand,
  type Message,
  ReceiveMessageCommand,
  SQSClient,
  type SQSClientConfig,
} from "@aws-sdk/client-sqs"
import type { EmailDeliveryFeedbackStore, EmailDeliveryRecord } from "./delivery.js"
import { DAY_MS, isRecord } from "./internal.js"

export type SesBounceType = "Permanent" | "Transient" | "Undetermined"

interface SesFeedbackEventBase {
  // The SES message ID, which the delivery table stores as `providerMessageId`.
  messageId: string
  // The addresses the bounce or complaint names, without display names.
  recipients: string[]
  // When the receiving server reported the bounce or complaint.
  timestamp: Date
  feedbackId: string
  // The message tags, such as `ses:configuration-set` and the app's own `type` tag.
  tags: Record<string, string[]>
}

export interface SesBounceEvent extends SesFeedbackEventBase {
  type: "bounce"
  bounceType: SesBounceType
  // Such as `General`, `NoEmail`, `MailboxFull` or `OnAccountSuppressionList`.
  bounceSubType: string
}

export interface SesComplaintEvent extends SesFeedbackEventBase {
  type: "complaint"
  // The `Feedback-Type` of the report, such as `abuse`, when the report has one.
  feedbackType?: string
  // `OnAccountSuppressionList` when SES suppressed the send, otherwise unset.
  complaintSubType?: string
}

export type SesFeedbackEvent = SesBounceEvent | SesComplaintEvent

export type UndeliverableKind = "hard-bounce" | "soft-bounce" | "complaint"

export interface UndeliverableEmail {
  email: string
  kind: UndeliverableKind
  // The bounce subtype, or the complaint's feedback type, such as `NoEmail` or `abuse`.
  reason: string
  // The SES message ID of the email that bounced or drew the complaint.
  messageId: string
  // The delivery row of that email, when the store has one.
  delivery?: EmailDeliveryRecord
  event: SesFeedbackEvent
}

export interface SoftBounceOptions {
  // Transient bounces for one address that make it undeliverable. Defaults to 3.
  count?: number
  // The window the bounces must fall in. Defaults to 14 days.
  withinDays?: number
}

export interface SesFeedbackHandlerOptions {
  // The delivery table. It records each outcome on the email's row, and soft bounces need it.
  store?: EmailDeliveryFeedbackStore
  // Called for each address SES reports as undeliverable, at least once per event, so keep it
  // idempotent. A throw leaves the event unhandled.
  onUndeliverable(email: UndeliverableEmail): Promise<void> | void
  softBounce?: SoftBounceOptions
  now?: () => Date
}

export interface SesFeedbackHandler {
  // Records the event and calls `onUndeliverable` when the address is undeliverable. Throws what
  // the hook or the store throws, so the caller keeps the event for a retry.
  handle(event: SesFeedbackEvent): Promise<void>
}

// `console` fits, and so does any logger that takes the message first and a record of details.
export interface SesFeedbackLogger {
  warn(message: string, details: Record<string, unknown>): void
  error(message: string, details: Record<string, unknown>): void
}

export interface SesFeedbackConsumerOptions extends SesFeedbackHandlerOptions {
  // The SQS queue that receives the app's bounce and complaint events.
  queueUrl: string
  // When omitted, the AWS SDK resolves the region from `AWS_REGION` or the shared AWS config.
  region?: string
  credentials?: SQSClientConfig["credentials"]
  // How long a received message stays hidden from other receives. A message whose hook failed
  // comes back after it. Defaults to 300 seconds.
  visibilityTimeoutSeconds?: number
  // How long the first receive waits for a message. Defaults to 10 seconds, at most 20.
  waitTimeSeconds?: number
  // Receives per `poll`, of up to 10 messages each. A poll stops early at a batch that is not
  // full. Defaults to 10.
  maxBatches?: number
  logger?: SesFeedbackLogger
}

export interface SesFeedbackPollResult {
  received: number
  // Handled and deleted.
  handled: number
  // Not a bounce or complaint, or not readable. Deleted without a call.
  ignored: number
  // The hook or the store threw. Left on the queue for a retry.
  failed: number
}

export interface SesFeedbackConsumer extends SesFeedbackHandler {
  // Receives the queued events, handles them and deletes the handled ones.
  poll(): Promise<SesFeedbackPollResult>
}

const DEFAULT_SOFT_BOUNCE_COUNT = 3

const DEFAULT_SOFT_BOUNCE_DAYS = 14

const DEFAULT_VISIBILITY_TIMEOUT_SECONDS = 300

const DEFAULT_WAIT_TIME_SECONDS = 10

const DEFAULT_MAX_BATCHES = 10

// The most messages one SQS receive returns.
const BATCH_SIZE = 10

const BOUNCE_TYPES = new Set<string>(["Permanent", "Transient", "Undetermined"])

interface ErrorSummary {
  name: string
  code?: string
}

// The hook's error is the app's own, and its message can quote an address, such as a Prisma
// validation error that prints its arguments. Only the name and the code are logged.
function getErrorSummary(error: unknown): ErrorSummary {
  if (!(error instanceof Error)) {
    return { name: typeof error }
  }

  const code = "code" in error && typeof error.code === "string" ? error.code : undefined

  return { name: error.name, ...(code && { code }) }
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {}
}

function getString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined
}

function parseDate(value: unknown): Date | undefined {
  const date = typeof value === "string" ? new Date(value) : undefined

  return date && !Number.isNaN(date.getTime()) ? date : undefined
}

// A DSN can name the recipient as `Name <email>`. Only the address part is kept.
function parseAddress(value: unknown): string | undefined {
  const address = getString(value)?.trim()
  const bracketed = address?.match(/<([^<>]+)>\s*$/)?.[1]

  return bracketed?.trim() ?? address
}

function parseRecipients(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return
  }

  const recipients = value.map(recipient =>
    isRecord(recipient) ? parseAddress(recipient.emailAddress) : undefined,
  )

  if (!recipients.length || !recipients.every(recipient => recipient !== undefined)) {
    return
  }

  return recipients
}

function parseTags(value: unknown): Record<string, string[]> {
  if (!isRecord(value)) {
    return {}
  }

  const entries = Object.entries(value).filter(([, values]) =>
    Array.isArray(values) ? values.every(item => typeof item === "string") : false,
  )

  return Object.fromEntries(entries) as Record<string, string[]>
}

// An SNS subscription without raw message delivery wraps the event in a notification envelope.
function unwrapSnsEnvelope(value: unknown): unknown {
  if (isRecord(value) && value.Type === "Notification" && typeof value.Message === "string") {
    return parseJson(value.Message)
  }

  return value
}

// Reads one SES event-publishing record, as a JSON string or a parsed object, and returns the
// bounce or complaint it holds. Returns `undefined` for any other event type and for a record
// that is not a well-formed bounce or complaint. Also reads SES notifications, which name the
// type `notificationType`, and SNS envelopes.
export function parseSesFeedbackEvent(input: unknown): SesFeedbackEvent | undefined {
  const record = unwrapSnsEnvelope(typeof input === "string" ? parseJson(input) : input)

  if (!isRecord(record) || !isRecord(record.mail)) {
    return
  }

  const type = record.eventType ?? record.notificationType
  const messageId = getString(record.mail.messageId)
  const tags = parseTags(record.mail.tags)

  if (type === "Bounce" && isRecord(record.bounce)) {
    const { bounce } = record
    const bounceType = getString(bounce.bounceType)
    const recipients = parseRecipients(bounce.bouncedRecipients)
    const timestamp = parseDate(bounce.timestamp)
    const feedbackId = getString(bounce.feedbackId)

    if (!messageId || !recipients || !timestamp || !feedbackId) {
      return
    }

    if (!bounceType || !BOUNCE_TYPES.has(bounceType)) {
      return
    }

    return {
      type: "bounce",
      messageId,
      recipients,
      timestamp,
      feedbackId,
      tags,
      bounceType: bounceType as SesBounceType,
      bounceSubType: getString(bounce.bounceSubType) ?? "Undetermined",
    }
  }

  if (type === "Complaint" && isRecord(record.complaint)) {
    const { complaint } = record
    const recipients = parseRecipients(complaint.complainedRecipients)
    const timestamp = parseDate(complaint.timestamp)
    const feedbackId = getString(complaint.feedbackId)
    const feedbackType = getString(complaint.complaintFeedbackType)
    const complaintSubType = getString(complaint.complaintSubType)

    if (!messageId || !recipients || !timestamp || !feedbackId) {
      return
    }

    return {
      type: "complaint",
      messageId,
      recipients,
      timestamp,
      feedbackId,
      tags,
      ...(feedbackType && { feedbackType }),
      ...(complaintSubType && { complaintSubType }),
    }
  }
}

function getReason(event: SesFeedbackEvent): string {
  if (event.type === "bounce") {
    return event.bounceSubType
  }

  return event.feedbackType ?? event.complaintSubType ?? "complaint"
}

// Whether the row already holds this event, so a redelivered message calls no hook again.
function isRecorded(delivery: EmailDeliveryRecord, event: SesFeedbackEvent): boolean {
  const recordedAt = event.type === "bounce" ? delivery.bouncedAt : delivery.complainedAt

  return recordedAt?.getTime() === event.timestamp.getTime()
}

// Handles SES bounce and complaint events, however they arrive.
export function createSesFeedbackHandler({
  store,
  onUndeliverable,
  softBounce: {
    count: softBounceCount = DEFAULT_SOFT_BOUNCE_COUNT,
    withinDays = DEFAULT_SOFT_BOUNCE_DAYS,
  } = {},
  now = () => new Date(),
}: SesFeedbackHandlerOptions): SesFeedbackHandler {
  if (!Number.isInteger(softBounceCount) || softBounceCount < 1) {
    throw new RangeError("Set softBounce.count to a whole number of at least 1.")
  }

  if (Number.isNaN(withinDays) || withinDays <= 0) {
    throw new RangeError("Set softBounce.withinDays to more than 0.")
  }

  // The row's earlier transient bounces in the window, plus this one, reach the threshold. Every
  // later bounce in the streak calls the hook again, so an app that cleared the flag while the
  // inbox still bounces flags it again on the next one. The count needs the row: without it,
  // soft bounces are ignored.
  async function isSoftBounceLimitReached(
    delivery: EmailDeliveryRecord | undefined,
  ): Promise<boolean> {
    if (!store || !delivery) {
      return false
    }

    const earlier = await store.countBounces({
      recipient: delivery.recipient,
      bounceType: "Transient",
      since: new Date(now().getTime() - withinDays * DAY_MS),
    })

    return earlier + 1 >= softBounceCount
  }

  async function getKind(
    event: SesFeedbackEvent,
    delivery: EmailDeliveryRecord | undefined,
  ): Promise<UndeliverableKind | undefined> {
    if (event.type === "complaint") {
      return "complaint"
    }

    if (event.bounceType === "Permanent") {
      return "hard-bounce"
    }

    if (event.bounceType === "Transient" && (await isSoftBounceLimitReached(delivery))) {
      return "soft-bounce"
    }
  }

  async function record(delivery: EmailDeliveryRecord, event: SesFeedbackEvent): Promise<void> {
    const data =
      event.type === "bounce"
        ? { bounceType: event.bounceType, bouncedAt: event.timestamp }
        : { complainedAt: event.timestamp }

    await store?.update(delivery.id, { status: delivery.status, attempts: delivery.attempts }, data)
  }

  async function handle(event: SesFeedbackEvent): Promise<void> {
    const delivery = await store?.findByProviderMessageId(event.messageId)

    if (delivery && isRecorded(delivery, event)) {
      return
    }

    const kind = await getKind(event, delivery)

    if (kind) {
      const reason = getReason(event)

      for (const email of event.recipients) {
        await onUndeliverable({
          email,
          kind,
          reason,
          messageId: event.messageId,
          ...(delivery && { delivery }),
          event,
        })
      }
    }

    // Recorded only after every hook call succeeded, so a failed hook runs again on redelivery.
    if (delivery) {
      await record(delivery, event)
    }
  }

  return { handle }
}

// Polls the app's SQS queue of SES bounce and complaint events. Run `poll` from a schedule.
export function createSesFeedbackConsumer({
  queueUrl,
  region,
  credentials,
  visibilityTimeoutSeconds = DEFAULT_VISIBILITY_TIMEOUT_SECONDS,
  waitTimeSeconds = DEFAULT_WAIT_TIME_SECONDS,
  maxBatches = DEFAULT_MAX_BATCHES,
  logger = console,
  ...handlerOptions
}: SesFeedbackConsumerOptions): SesFeedbackConsumer {
  const { handle } = createSesFeedbackHandler(handlerOptions)
  const client = new SQSClient({ region, credentials })

  // Resolves whether the message can be deleted: handled, or never readable.
  async function handleMessage(message: Message, result: SesFeedbackPollResult): Promise<boolean> {
    const event = parseSesFeedbackEvent(message.Body ?? "")

    if (!event) {
      result.ignored++
      logger.warn("SES feedback message ignored", { sqsMessageId: message.MessageId })

      return true
    }

    try {
      await handle(event)
      result.handled++

      return true
    } catch (error) {
      result.failed++
      logger.error("SES feedback handling failed, retrying", {
        sqsMessageId: message.MessageId,
        type: event.type,
        error: getErrorSummary(error),
      })

      return false
    }
  }

  async function deleteMessages(messages: Message[]): Promise<void> {
    const entries = messages.flatMap((message, index) =>
      message.ReceiptHandle ? [{ Id: String(index), ReceiptHandle: message.ReceiptHandle }] : [],
    )

    if (!entries.length) {
      return
    }

    const { Failed = [] } = await client.send(
      new DeleteMessageBatchCommand({ QueueUrl: queueUrl, Entries: entries }),
    )

    // An undeleted message comes back, and its delivery row stops a second hook call.
    if (Failed.length) {
      logger.warn("SES feedback messages not deleted", {
        count: Failed.length,
        codes: Failed.map(failure => failure.Code),
      })
    }
  }

  async function poll(): Promise<SesFeedbackPollResult> {
    const result: SesFeedbackPollResult = { received: 0, handled: 0, ignored: 0, failed: 0 }

    for (let batch = 0; batch < maxBatches; batch++) {
      const { Messages: messages = [] } = await client.send(
        new ReceiveMessageCommand({
          QueueUrl: queueUrl,
          MaxNumberOfMessages: BATCH_SIZE,
          VisibilityTimeout: visibilityTimeoutSeconds,
          // Only the first receive waits. A full batch means more messages are queued.
          WaitTimeSeconds: batch === 0 ? waitTimeSeconds : 0,
        }),
      )

      result.received += messages.length

      const handled: Message[] = []

      // One at a time, so a soft-bounce count sees the bounces handled before it.
      for (const message of messages) {
        if (await handleMessage(message, result)) {
          handled.push(message)
        }
      }

      await deleteMessages(handled)

      if (messages.length < BATCH_SIZE) {
        break
      }
    }

    return result
  }

  return { handle, poll }
}
