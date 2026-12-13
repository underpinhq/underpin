import type { PgBoss, Queue, WorkOptions } from "pg-boss"
import type { ReactElement } from "react"
import type { Address } from "./address.js"
import { type EmailDeliveryKey, type EmailSendOutcome, isDelivered } from "./delivery.js"
import { isRecord } from "./internal.js"
import { assertEmailTemplate, createTemplateElement, type EmailTemplate } from "./template.js"

// The worker renders the template from JSON props when the job runs.
export interface QueuedEmail<Context = unknown> {
  // The template's `emailType`.
  type: string
  // pg-boss serializes props as JSON, so a `Date` arrives as a string.
  props: Record<string, unknown>
  to: Address
  subject: string
  replyTo?: Address
  dedupeKey: string
  // Identifies the reader whose preferences the `send` hook checks.
  userId?: string
  topic?: string
  // JSON data for hooks, such as a reminder ID for `onSent`.
  context?: Context
}

export interface QueuedEmailContent {
  subject: string
  react: ReactElement
  tags: { type: string }
  replyTo?: Address
  // A `send` hook can override the job's topic.
  topic?: string
}

export interface QueuedEmailMessage extends QueuedEmailContent {
  to: Address
}

// Pass the result of `createEmailDelivery` here.
export interface EmailQueueDelivery {
  send(message: QueuedEmailMessage, key: EmailDeliveryKey): Promise<EmailSendOutcome>
}

export interface EmailQueueRetryOptions {
  retryLimit: number
  // Initial delay in seconds. Later delays double with jitter.
  retryDelay: number
  retryBackoff: true
  // pg-boss fails active runs after this many seconds.
  expireInSeconds: number
}

export interface EmailRetryWindow {
  // Shortest time from the first failure to the last retry, with minimum jitter.
  minMs: number
  // Longest retry window with maximum jitter.
  maxMs: number
  // Includes every run timing out. Claims waiting for the outcome must outlast this window.
  maxLifetimeMs: number
}

export interface EmailRetryConfig {
  // Match the delivery table's `staleAfterMs`. Defaults to 10 minutes.
  staleAfterMs?: number
  // Defaults to 6. Minimum 1.
  retryLimit?: number
  // Defaults to the smallest delay of at least 60 seconds that keeps `minMs` above `staleAfterMs`.
  retryDelay?: number
  // Defaults to 15 minutes.
  expireInSeconds?: number
}

type DedupeOptions =
  // Include the round (such as `${ad.id}-round-2`) to send again for a new occasion.
  | { occasion: string; dedupeKey?: never }
  // Supply the full key to reuse an existing format.
  | { dedupeKey: string; occasion?: never }

export type EnqueueEmailOptions<Context = unknown> = DedupeOptions & {
  to: Address
  // Defaults to the template's subject for these props.
  subject?: string
  replyTo?: Address
  userId?: string
  // Chute checks the reader's subscription to this topic.
  topic?: string
  context?: Context
}

// Pass a pg-boss instance or a wrapper.
export interface EmailQueueSender {
  send(name: string, data: object, options: EmailQueueRetryOptions): Promise<string | null>
}

// Include `retryCount` and `retryLimit` so the handler can identify the final attempt.
export interface EmailQueueJob {
  id?: string
  data: unknown
  retryCount?: number
  retryLimit?: number
}

export interface EmailQueueRun {
  // Set on the last run to call `onFailed` instead of `onRetry`.
  isFinalAttempt?: boolean
}

export type EmailQueueWorkOptions = Omit<
  WorkOptions,
  "batchSize" | "includeMetadata" | "perJobResults" | "transactional"
>

// `retry` controls backoff. Setting `retryDelayMax` could shorten the retry window.
export type EmailQueueSettings = Omit<
  Queue,
  "name" | "policy" | "partition" | "retryDelayMax" | keyof EmailQueueRetryOptions
>

// The queue puts exceptions under `err` for pino.
export interface EmailQueueLogger {
  error(message: string, details: Record<string, unknown>): void
}

export interface EmailQueueRunInfo {
  queue: string
  jobId?: string
  type?: string
  // 1 for the first run.
  attempt?: number
  isFinalAttempt: boolean
}

export interface EmailDedupeKeyParts {
  type: string
  occasion: string
  to: Address
  // The address from `to` with its original casing.
  email: string
}

export type EmailQueueHook<Context> = (
  email: QueuedEmail<Context>,
  outcome: EmailSendOutcome,
) => Promise<void> | void

export interface EmailQueueClientOptions {
  // Defaults to `email.send`. Change the name for incompatible payloads so old jobs stay separate.
  name?: string
  // Register each queued template once. Send sign-in links inline with `sendWithRetry`.
  templates: readonly EmailTemplate<never>[]
  retry?: EmailRetryConfig
  // Defaults to template type, encoded occasion and lowercase address. Changing the format
  // on a live queue can resend emails under new keys.
  formatDedupeKey?: (parts: EmailDedupeKeyParts) => string
}

export interface EmailQueueOptions<Context> extends EmailQueueClientOptions {
  delivery: EmailQueueDelivery
  // Return `undefined` to fall back to `delivery`.
  send?: (
    email: QueuedEmail<Context>,
    content: QueuedEmailContent,
  ) => Promise<EmailSendOutcome> | undefined
  // Runs for sent emails, including duplicates of sent rows. Keep this hook idempotent
  // because throwing retries the job.
  onSent?: EmailQueueHook<Context>
  // Runs on refusal (job completes) or exhausted retries (job fails).
  // The queue logs hook errors without retrying.
  onFailed?: EmailQueueHook<Context>
  // Runs before a retry. The final attempt calls `onFailed` instead.
  onRetry?: EmailQueueHook<Context>
  // Defaults to `console`. Invalid jobs and `onFailed` errors always reach this logger.
  logger?: EmailQueueLogger
  // Defaults to logging refusals, exhausted retries and retries with a cause.
  logOutcomes?: boolean
  // Passed to `createQueue` and `updateQueue` alongside the retry options.
  queue?: EmailQueueSettings
  // Call `run` once per job and propagate errors so pg-boss can retry.
  wrapRun?: (run: () => Promise<void>, info: EmailQueueRunInfo) => Promise<void>
}

export interface EmailQueueClient<Context> {
  name: string
  retryOptions: EmailQueueRetryOptions
  retryWindow: EmailRetryWindow
  // Throws for an unregistered template or missing subject.
  createJob<Props>(
    template: EmailTemplate<Props>,
    props: Props,
    options: EnqueueEmailOptions<Context>,
  ): QueuedEmail<Context>
  enqueue<Props>(
    boss: EmailQueueSender,
    template: EmailTemplate<Props>,
    props: Props,
    options: EnqueueEmailOptions<Context>,
  ): Promise<string | null>
}

export interface EmailQueue<Context> extends EmailQueueClient<Context> {
  // Throws `EmailRetryError` for retryable sends. Invalid payloads return `undefined`.
  handle(data: unknown, run?: EmailQueueRun): Promise<EmailSendOutcome | undefined>
  // Pass one job per batch. A throw fails the entire batch and can resend other emails.
  handler(jobs: readonly EmailQueueJob[]): Promise<void>
  // Creates or updates the queue and starts a worker with one job per batch and retry metadata.
  work(
    boss: Pick<PgBoss, "createQueue" | "getQueue" | "updateQueue" | "work">,
    options?: EmailQueueWorkOptions,
  ): Promise<string>
}

// `cause` preserves the original exception for error reporters.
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

// Before retry `n`, pg-boss waits between 2^(n - 1) and 2^n times `retryDelay`.
function getMinWindowFactor(retryLimit: number): number {
  return 2 ** retryLimit - 1
}

function getMaxWindowFactor(retryLimit: number): number {
  return 2 ** (retryLimit + 1) - 2
}

// Even the shortest retry window must let a worker reclaim a row after a crash.
function getEmailRetryOptions({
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

function getEmailRetryWindow({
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

// Template types exclude `:`. Encode colons in the occasion to avoid key collisions.
function formatDefaultDedupeKey({ type, occasion, email }: EmailDedupeKeyParts): string {
  return `${type}:${encodeURIComponent(occasion)}:${email.toLowerCase()}`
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
    (value.userId === undefined || typeof value.userId === "string") &&
    (value.topic === undefined || typeof value.topic === "string")
  )
}

// Short retention can delete a waiting job before its final attempt, bypassing `onFailed`.
// `deleteAfterSeconds` applies only to finished jobs.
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

// Use in a process that only queues mail. Share templates and options with the worker.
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
    createJob,
    enqueue,
  }
}

// Queue one job per recipient. Workers render the template and send through the delivery table.
export function createEmailQueue<Context = undefined>({
  delivery,
  send,
  onSent,
  onFailed,
  onRetry,
  logger = console,
  logOutcomes = true,
  queue: settings,
  wrapRun,
  ...clientOptions
}: EmailQueueOptions<Context>): EmailQueue<Context> {
  const client = createEmailQueueClient<Context>(clientOptions)
  const { name, retryOptions, retryWindow } = client
  const templates = new Map(clientOptions.templates.map(template => [template.emailType, template]))

  assertRetention(settings, retryWindow)

  // Rethrowing here would retry a refused email.
  async function runOnFailed(email: QueuedEmail<Context>, outcome: EmailSendOutcome) {
    try {
      await onFailed?.(email, outcome)
    } catch (error) {
      logger.error("Email onFailed hook failed", { queue: name, type: email.type, err: error })
    }
  }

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

  async function handle(
    payload: unknown,
    { isFinalAttempt = false }: EmailQueueRun = {},
  ): Promise<EmailSendOutcome | undefined> {
    // Retries cannot repair a malformed payload.
    if (!isQueuedEmail(payload)) {
      logger.error("Email job holds no queued email", { queue: name })
      return
    }

    const email = payload as QueuedEmail<Context>
    const template = templates.get(email.type)

    // A newer worker may recognize the template on retry.
    if (!template) {
      throw new Error(`No email template has the type "${email.type}".`)
    }

    const content: QueuedEmailContent = {
      subject: email.subject,
      react: createTemplateElement(template, email.props),
      tags: { type: email.type },
      ...(email.replyTo !== undefined && { replyTo: email.replyTo }),
      ...(email.topic !== undefined && { topic: email.topic }),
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

  async function handler(jobs: readonly EmailQueueJob[]): Promise<void> {
    for (const job of jobs) {
      const info = getRunInfo(name, job)

      async function run() {
        await handle(job.data, { isFinalAttempt: info.isFinalAttempt })
      }

      await (wrapRun ? wrapRun(run, info) : run())
    }
  }

  async function work(
    boss: Pick<PgBoss, "createQueue" | "getQueue" | "updateQueue" | "work">,
    options: EmailQueueWorkOptions = {},
  ): Promise<string> {
    const queueOptions = { ...settings, ...retryOptions }

    // `createQueue` ignores changes to an existing queue.
    if (await boss.getQueue(name)) {
      await boss.updateQueue(name, queueOptions)
    } else {
      await boss.createQueue(name, queueOptions)
    }

    return await boss.work(name, { ...options, batchSize: 1, includeMetadata: true }, handler)
  }

  return { ...client, handle, handler, work }
}
