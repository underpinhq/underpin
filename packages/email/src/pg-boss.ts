import type { PgBoss, Queue, WorkOptions } from "pg-boss"
import type { ReactElement } from "react"
import type { Address } from "./address.js"
import { type EmailDeliveryKey, type EmailSendOutcome, isDelivered } from "./delivery.js"
import { assertEmailTemplate, createTemplateElement, type EmailTemplate } from "./template.js"

// One queued email, as the job's JSON payload. The job renders the template from `type` and
// `props`, so the payload never holds HTML.
export interface QueuedEmail<Context = unknown> {
  // The template's `emailType`.
  type: string
  // The template's props. pg-boss stores them as JSON, so a `Date` arrives as a string.
  props: Record<string, unknown>
  to: Address
  subject: string
  replyTo?: Address
  dedupeKey: string
  // The reader a preference belongs to, for a notification `send` hook.
  userId?: string
  // App data the hooks read, such as the effect `onSent` applies. Stored as JSON too.
  context?: Context
}

// The message a queued email renders to, without its recipient.
export interface QueuedEmailContent {
  subject: string
  react: ReactElement
  tags: { type: string }
  replyTo?: Address
}

export interface QueuedEmailMessage extends QueuedEmailContent {
  to: Address
}

// `createEmailDelivery` from this package fits as is.
export interface EmailQueueDelivery {
  send(message: QueuedEmailMessage, key: EmailDeliveryKey): Promise<EmailSendOutcome>
}

// The queue options pg-boss reads. Pass them to `createQueue`, `updateQueue` or `send`.
export interface EmailQueueRetryOptions {
  retryLimit: number
  // Seconds before the first retry. Each later retry doubles it, with jitter.
  retryDelay: number
  retryBackoff: true
  // Seconds a run may stay active before pg-boss counts it as failed and retries it.
  expireInSeconds: number
}

export interface EmailRetryWindow {
  // The shortest time from the first failure to the last retry, with the jitter at its minimum.
  minMs: number
  // The longest, with the jitter at its maximum.
  maxMs: number
  // The longest a job can live: `maxMs` plus every run hanging until it expires. A claim that
  // waits for the email's outcome must last longer than this.
  maxLifetimeMs: number
}

export interface EmailRetryConfig {
  // The `staleAfterMs` of the delivery helper the queue sends through. Defaults to 10 minutes,
  // as in `createEmailDelivery`.
  staleAfterMs?: number
  // Defaults to 6.
  retryLimit?: number
  // Defaults to the smallest delay, at least 60 seconds, whose shortest window exceeds
  // `staleAfterMs`.
  retryDelay?: number
  // Defaults to 15 minutes.
  expireInSeconds?: number
}

type DedupeOptions =
  // The occasion and its round, such as `${ad.id}-round-2`. The key is the template, the
  // occasion and the recipient's address, so a rerun of the round sends nobody a second copy and
  // a new round sends again.
  | { occasion: string; dedupeKey?: never }
  // The whole key, for an app that already stores keys in another format.
  | { dedupeKey: string; occasion?: never }

export type EnqueueEmailOptions<Context = unknown> = DedupeOptions & {
  to: Address
  // Defaults to the template's `subject` for the props.
  subject?: string
  replyTo?: Address
  userId?: string
  context?: Context
}

// What `enqueue` calls. A pg-boss instance fits, and so does an app's own wrapper around one.
export interface EmailQueueSender {
  send(name: string, data: object, options: EmailQueueRetryOptions): Promise<string | null>
}

// A pg-boss job, as `work` fetches it: with metadata, so the handler knows the last attempt.
export interface EmailQueueJob {
  id?: string
  data: unknown
  retryCount?: number
  retryLimit?: number
}

export interface EmailQueueRun {
  // Whether a throw from this run fails the job for good instead of retrying it.
  isFinalAttempt?: boolean
}

// Worker options `work` passes through. It sets the batch size and metadata itself.
export type EmailQueueWorkOptions = Omit<
  WorkOptions,
  "batchSize" | "includeMetadata" | "perJobResults" | "transactional"
>

// Queue settings `work` passes to `createQueue` and `updateQueue`, such as `heartbeatSeconds`.
// The retry options come from `retry`, and `retryDelayMax` would cut the retry window short.
export type EmailQueueSettings = Omit<
  Queue,
  "name" | "policy" | "partition" | "retryDelayMax" | keyof EmailQueueRetryOptions
>

// `console` fits, and so does any logger that takes the message first and a record of details.
// A cause sits under `err`, the key pino serializes.
export interface EmailQueueLogger {
  error(message: string, details: Record<string, unknown>): void
}

// One run of one job, as `wrapRun` receives it.
export interface EmailQueueRunInfo {
  queue: string
  // The pg-boss job ID.
  jobId?: string
  // The template's `emailType`, when the payload names one.
  type?: string
  // 1 for the first run.
  attempt?: number
  isFinalAttempt: boolean
}

export interface EmailPayloadReader {
  // The template for an `emailType`, such as to fill a field an older payload lacks.
  getTemplate(type: string): EmailTemplate<never> | undefined
}

// The parts of a dedupe key, for `formatDedupeKey`.
export interface EmailDedupeKeyParts {
  type: string
  occasion: string
  to: Address
  // The email part of `to`, as given.
  email: string
}

export type EmailQueueHook<Context> = (
  email: QueuedEmail<Context>,
  outcome: EmailSendOutcome,
) => Promise<void> | void

// What an enqueue-only client needs: no delivery, so it runs anywhere that queues email.
export interface EmailQueueClientOptions {
  // Defaults to `email.send`. Give a new payload format a new name, so jobs an older release
  // queued during a deploy never reach a handler that cannot read them.
  name?: string
  // Every template the queue sends. Auth emails send inline with `sendWithRetry` instead.
  templates: readonly EmailTemplate<never>[]
  retry?: EmailRetryConfig
  // Builds the key from an `occasion`. Defaults to `getEmailDedupeKey`. Changing it for a live
  // queue changes every key, so an email already sent under the old key sends again.
  formatDedupeKey?: (parts: EmailDedupeKeyParts) => string
}

export interface EmailQueueOptions<Context> extends EmailQueueClientOptions {
  delivery: EmailQueueDelivery
  // Sends the email another way, such as through `notifications.notify`. Returns `undefined` to
  // send it through `delivery`.
  send?: (
    email: QueuedEmail<Context>,
    content: QueuedEmailContent,
  ) => Promise<EmailSendOutcome> | undefined
  // Runs once the email went out, in this run or an earlier one with the same key, and never for
  // a failed or skipped email. A throw retries the job, so keep it idempotent.
  onSent?: EmailQueueHook<Context>
  // Runs when the email failed for good: on a `failed` outcome, which completes the job, and on a
  // `retry` outcome in the last attempt, after which pg-boss marks the job failed. A throw is
  // logged and never retries the job, so a refusal is never sent again.
  onFailed?: EmailQueueHook<Context>
  // Runs before the job throws for a retry. The last attempt runs `onFailed` instead. The queue
  // logs a failure itself, so neither hook needs to.
  onRetry?: EmailQueueHook<Context>
  // Logs a refusal, exhausted retries, a retry with a cause (such as a channel that threw), a
  // job that holds no queued email and a throw from `onFailed`. Defaults to `console`.
  logger?: EmailQueueLogger
  // Whether to log a refusal, exhausted retries and a retry with a cause. Defaults to `true`. Turn
  // it off while `onFailed` and `onRetry` still log these themselves.
  logOutcomes?: boolean
  // Reads a job's data before the queue checks it, such as to upgrade a payload an older release
  // queued. Returns the payload in the current shape.
  readPayload?: (data: unknown, reader: EmailPayloadReader) => unknown
  // Passed to `createQueue` and `updateQueue` by `work`, next to the retry options.
  queue?: EmailQueueSettings
  // Wraps each run `work` starts, such as in a tracing span. Call `run` once and return or
  // rethrow what it does: a throw retries the job.
  wrapRun?: (run: () => Promise<void>, info: EmailQueueRunInfo) => Promise<void>
}

export interface EmailQueueClient<Context> {
  name: string
  retryOptions: EmailQueueRetryOptions
  retryWindow: EmailRetryWindow
  // The template for an `emailType`, or `undefined` for one the queue does not send.
  getTemplate(type: string): EmailTemplate<never> | undefined
  // The job payload for one email. Throws for a template the queue does not send, or one with
  // no subject.
  createJob<Props>(
    template: EmailTemplate<Props>,
    props: Props,
    options: EnqueueEmailOptions<Context>,
  ): QueuedEmail<Context>
  // Puts one email on the queue and resolves the job ID.
  enqueue<Props>(
    boss: EmailQueueSender,
    template: EmailTemplate<Props>,
    props: Props,
    options: EnqueueEmailOptions<Context>,
  ): Promise<string | null>
}

export interface EmailQueue<Context> extends EmailQueueClient<Context> {
  // Sends one job's email. Throws an `EmailRetryError` when the send is worth another run.
  // Resolves `undefined` for a job that holds no queued email, which no retry can fix.
  handle(data: unknown, run?: EmailQueueRun): Promise<EmailSendOutcome | undefined>
  // The pg-boss handler. Give it one job per batch: a throw fails every job in the batch, so a
  // retry for one job would send the others again.
  handler(jobs: readonly EmailQueueJob[]): Promise<void>
  // Creates or updates the queue with the retry options and `queue`, then starts a worker that
  // fetches one job at a time with its metadata.
  work(
    boss: Pick<PgBoss, "createQueue" | "getQueue" | "updateQueue" | "work">,
    options?: EmailQueueWorkOptions,
  ): Promise<string>
}

// Thrown for a send worth another run, so pg-boss retries the job. `cause` holds what the send
// threw, such as a notification channel's error, so an error reporter shows the real failure.
export class EmailRetryError extends Error {
  override readonly name = "EmailRetryError"
  readonly code: string

  constructor(type: string, code: string, cause?: unknown) {
    const reason = cause instanceof Error ? ` (${cause.message})` : ""
    super(
      `The ${type} email will be retried: ${code}${reason}.`,
      cause === undefined ? undefined : { cause },
    )
    this.code = code
  }
}

const DEFAULT_QUEUE_NAME = "email.send"

const DEFAULT_STALE_AFTER_MS = 10 * 60 * 1000

const DEFAULT_RETRY_LIMIT = 6

const MIN_RETRY_DELAY_SECONDS = 60

const DEFAULT_EXPIRE_IN_SECONDS = 15 * 60

const SECOND_MS = 1000

// pg-boss waits between `retryDelay * 2^(n - 1)` and `retryDelay * 2^n` before retry `n`. These
// sum the shortest and the longest waits over every retry, in units of `retryDelay`.
function getMinWindowFactor(retryLimit: number): number {
  return 2 ** retryLimit - 1
}

function getMaxWindowFactor(retryLimit: number): number {
  return 2 ** (retryLimit + 1) - 2
}

// The pg-boss retry options for an email queue. The shortest retry window must exceed the
// delivery helper's `staleAfterMs`: a row a crashed worker left `sending` is taken over only
// after it, so a shorter window spends every retry on that row and never sends.
export function getEmailRetryOptions({
  staleAfterMs = DEFAULT_STALE_AFTER_MS,
  retryLimit = DEFAULT_RETRY_LIMIT,
  retryDelay,
  expireInSeconds = DEFAULT_EXPIRE_IN_SECONDS,
}: EmailRetryConfig = {}): EmailQueueRetryOptions {
  if (!Number.isInteger(retryLimit) || retryLimit < 1) {
    throw new RangeError("An email queue needs a retryLimit of at least 1.")
  }

  const minFactor = getMinWindowFactor(retryLimit)
  const delay =
    retryDelay ??
    Math.max(MIN_RETRY_DELAY_SECONDS, Math.floor(staleAfterMs / SECOND_MS / minFactor) + 1)

  if (delay * minFactor * SECOND_MS <= staleAfterMs) {
    throw new RangeError(
      `The email queue's shortest retry window (${delay * minFactor} seconds) must exceed staleAfterMs (${staleAfterMs / SECOND_MS} seconds).`,
    )
  }

  return { retryLimit, retryDelay: delay, retryBackoff: true, expireInSeconds }
}

// How long a job with these options keeps retrying, such as to size a claim that waits for it.
export function getEmailRetryWindow({
  retryLimit,
  retryDelay,
  expireInSeconds,
}: EmailQueueRetryOptions): EmailRetryWindow {
  const maxMs = retryDelay * getMaxWindowFactor(retryLimit) * SECOND_MS

  return {
    minMs: retryDelay * getMinWindowFactor(retryLimit) * SECOND_MS,
    maxMs,
    maxLifetimeMs: maxMs + (retryLimit + 1) * expireInSeconds * SECOND_MS,
  }
}

// The dedupe key for one email: the template, the occasion and the recipient's address in lower
// case, so a rerun of the same occasion sends nobody a second copy. A type never holds `:` and
// the occasion is URI-encoded, so two different emails never share a key.
export function getEmailDedupeKey(type: string, occasion: string, to: Address): string {
  const email = typeof to === "string" ? to : to.email

  return `${type}:${encodeURIComponent(occasion)}:${email.toLowerCase()}`
}

function formatDefaultDedupeKey({ type, occasion, to }: EmailDedupeKeyParts): string {
  return getEmailDedupeKey(type, occasion, to)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isAddress(value: unknown): value is Address {
  return typeof value === "string" || (isRecord(value) && typeof value.email === "string")
}

function isQueuedEmail(value: unknown): value is QueuedEmail<unknown> {
  return (
    isRecord(value) &&
    typeof value.type === "string" &&
    isRecord(value.props) &&
    isAddress(value.to) &&
    typeof value.subject === "string" &&
    typeof value.dedupeKey === "string" &&
    (value.replyTo === undefined || isAddress(value.replyTo)) &&
    (value.userId === undefined || typeof value.userId === "string")
  )
}

// pg-boss deletes a job left waiting in `created` or `retry` for `retentionSeconds`, counted again
// at each retry. A retention shorter than the longest wait would delete a job before its last
// attempt, so `onFailed` would never run. `deleteAfterSeconds` only removes finished jobs.
function assertRetention(
  settings: EmailQueueSettings | undefined,
  { maxMs }: EmailRetryWindow,
): void {
  const retentionSeconds = settings?.retentionSeconds

  if (retentionSeconds !== undefined && retentionSeconds * SECOND_MS <= maxMs) {
    throw new RangeError(
      `The email queue's retentionSeconds (${retentionSeconds}) must exceed its longest retry window (${maxMs / SECOND_MS} seconds).`,
    )
  }
}

function getRunInfo(
  name: string,
  { id, data, retryCount, retryLimit }: EmailQueueJob,
): EmailQueueRunInfo {
  const type = isRecord(data) && typeof data.type === "string" ? data.type : undefined

  return {
    queue: name,
    isFinalAttempt:
      retryCount !== undefined && retryLimit !== undefined && retryCount >= retryLimit,
    ...(id !== undefined && { jobId: id }),
    ...(type !== undefined && { type }),
    ...(retryCount !== undefined && { attempt: retryCount + 1 }),
  }
}

// Enqueues email onto the `email.send` queue without sending any, such as from an API process
// whose worker runs elsewhere. `createEmailQueue` adds the worker on top.
export function createEmailQueueClient<Context = undefined>({
  name = DEFAULT_QUEUE_NAME,
  templates,
  retry,
  formatDedupeKey = formatDefaultDedupeKey,
}: EmailQueueClientOptions): EmailQueueClient<Context> {
  const registry = new Map<string, EmailTemplate<never>>()

  for (const template of templates) {
    assertEmailTemplate(template)

    if (registry.has(template.emailType)) {
      throw new Error(`Two email templates have the type "${template.emailType}".`)
    }

    registry.set(template.emailType, template)
  }

  const retryOptions = getEmailRetryOptions(retry)

  function getTemplate(type: string): EmailTemplate<never> | undefined {
    return registry.get(type)
  }

  function getDedupeKey(
    type: string,
    to: Address,
    occasion: string | undefined,
    dedupeKey: string | undefined,
  ): string {
    if (dedupeKey) {
      return dedupeKey
    }

    if (!occasion) {
      throw new TypeError(`The ${type} email needs an occasion or a dedupeKey.`)
    }

    const email = typeof to === "string" ? to : to.email

    return formatDedupeKey({ type, occasion, to, email })
  }

  function createJob<Props>(
    template: EmailTemplate<Props>,
    props: Props,
    { occasion, dedupeKey, subject, ...options }: EnqueueEmailOptions<Context>,
  ): QueuedEmail<Context> {
    if (registry.get(template.emailType) !== template) {
      throw new Error(`The ${template.emailType} email is not one the queue sends.`)
    }

    const resolvedSubject = subject ?? template.subject?.(props)

    if (resolvedSubject === undefined) {
      throw new TypeError(`The ${template.emailType} email needs a subject.`)
    }

    return {
      ...options,
      type: template.emailType,
      props: props as Record<string, unknown>,
      subject: resolvedSubject,
      dedupeKey: getDedupeKey(template.emailType, options.to, occasion, dedupeKey),
    }
  }

  async function enqueue<Props>(
    boss: EmailQueueSender,
    template: EmailTemplate<Props>,
    props: Props,
    options: EnqueueEmailOptions<Context>,
  ): Promise<string | null> {
    return await boss.send(name, createJob(template, props, options), retryOptions)
  }

  return {
    name,
    retryOptions,
    retryWindow: getEmailRetryWindow(retryOptions),
    getTemplate,
    createJob,
    enqueue,
  }
}

// The `email.send` queue on pg-boss: one job per recipient, rendered in the job from the
// template's type and JSON props, and sent once per dedupe key through the delivery table.
export function createEmailQueue<Context = undefined>({
  delivery,
  send,
  onSent,
  onFailed,
  onRetry,
  logger = console,
  logOutcomes = true,
  readPayload,
  queue: settings,
  wrapRun,
  ...clientOptions
}: EmailQueueOptions<Context>): EmailQueue<Context> {
  const client = createEmailQueueClient<Context>(clientOptions)
  const { name, retryOptions, retryWindow, getTemplate } = client

  assertRetention(settings, retryWindow)

  // A throw here would retry the job and send a refused email again, so it is only logged.
  async function runOnFailed(email: QueuedEmail<Context>, outcome: EmailSendOutcome) {
    try {
      await onFailed?.(email, outcome)
    } catch (error) {
      logger.error("Email onFailed hook failed", { queue: name, type: email.type, err: error })
    }
  }

  // Logs a send that will not go out, and a retry that carries a cause, such as a channel that
  // threw. A plain retry, such as a throttled send, stays quiet until its last attempt.
  function logOutcome(
    email: QueuedEmail<Context>,
    { status, error, cause }: EmailSendOutcome,
    isFinalAttempt: boolean,
  ) {
    const details = {
      queue: name,
      type: email.type,
      ...(error && { code: error.code }),
      ...(cause !== undefined && { err: cause }),
    }

    if (status === "failed") {
      logger.error("Email refused, not retrying", details)
    } else if (status === "retry" && isFinalAttempt) {
      logger.error("Email retries exhausted", details)
    } else if (status === "retry" && cause !== undefined) {
      logger.error("Email send threw, retrying", details)
    }
  }

  function read(data: unknown): unknown {
    return readPayload ? readPayload(data, { getTemplate }) : data
  }

  async function handlePayload(
    payload: unknown,
    { isFinalAttempt = false }: EmailQueueRun = {},
  ): Promise<EmailSendOutcome | undefined> {
    // Completed, not thrown: a retry reads the same payload and fails the same way.
    if (!isQueuedEmail(payload)) {
      logger.error("Email job holds no queued email", { queue: name })
      return
    }

    const email = payload as QueuedEmail<Context>
    const template = getTemplate(email.type)

    // Thrown, not completed: a release that knows the template may pick the job up on a retry.
    if (!template) {
      throw new Error(`No email template has the type "${email.type}".`)
    }

    const content: QueuedEmailContent = {
      subject: email.subject,
      react: createTemplateElement(template, email.props),
      tags: { type: email.type },
      ...(email.replyTo !== undefined && { replyTo: email.replyTo }),
    }

    const outcome =
      (await send?.(email, content)) ??
      (await delivery.send(
        { ...content, to: email.to },
        { type: email.type, dedupeKey: email.dedupeKey },
      ))

    if (logOutcomes) {
      logOutcome(email, outcome, isFinalAttempt)
    }

    if (outcome.status === "retry") {
      if (isFinalAttempt) {
        await runOnFailed(email, outcome)
      } else {
        await onRetry?.(email, outcome)
      }

      throw new EmailRetryError(email.type, outcome.error?.code ?? "in-flight", outcome.cause)
    }

    if (outcome.status === "failed") {
      await runOnFailed(email, outcome)
    }

    if (isDelivered(outcome)) {
      await onSent?.(email, outcome)
    }

    return outcome
  }

  async function handle(data: unknown, run?: EmailQueueRun): Promise<EmailSendOutcome | undefined> {
    return await handlePayload(read(data), run)
  }

  async function handler(jobs: readonly EmailQueueJob[]): Promise<void> {
    for (const job of jobs) {
      // A throw from `readPayload` surfaces inside the run, so `wrapRun` sees it too.
      let payload: unknown
      let readFailure: { error: unknown } | undefined

      try {
        payload = read(job.data)
      } catch (error) {
        readFailure = { error }
      }

      const info = getRunInfo(name, { ...job, data: payload })

      async function run() {
        if (readFailure) {
          throw readFailure.error
        }

        await handlePayload(payload, { isFinalAttempt: info.isFinalAttempt })
      }

      await (wrapRun ? wrapRun(run, info) : run())
    }
  }

  async function work(
    boss: Pick<PgBoss, "createQueue" | "getQueue" | "updateQueue" | "work">,
    options: EmailQueueWorkOptions = {},
  ): Promise<string> {
    const queueOptions = { ...settings, ...retryOptions }

    // `createQueue` leaves an existing queue as it is, so changed options need an update.
    if (await boss.getQueue(name)) {
      await boss.updateQueue(name, queueOptions)
    } else {
      await boss.createQueue(name, queueOptions)
    }

    return await boss.work(name, { ...options, batchSize: 1, includeMetadata: true }, handler)
  }

  return { ...client, handle, handler, work }
}
