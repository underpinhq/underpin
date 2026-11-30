import { beforeEach, describe, expect, it } from "bun:test"
import type { PgBoss } from "pg-boss"
import { createElement } from "react"
import {
  createEmailDelivery,
  type EmailDeliveryRecord,
  type EmailDeliveryStore,
  type EmailSendOutcome,
  type MailerSendResult,
} from "~/index"
import {
  createEmailQueue,
  createEmailQueueClient,
  type EmailQueueSender,
  EmailRetryError,
  type EmailQueueOptions,
  getEmailDedupeKey,
  getEmailRetryOptions,
  getEmailRetryWindow,
  type QueuedEmailMessage,
} from "~/pg-boss"
import type { EmailTemplate } from "~/react"

interface ReminderProps {
  domain: string
}

interface ReminderContext {
  subscriptionId: string
}

const Reminder: EmailTemplate<ReminderProps> = Object.assign(
  ({ domain }: ReminderProps) => createElement("p", null, `Submit your ad for ${domain}.`),
  { emailType: "ad-reminder", subject: ({ domain }: ReminderProps) => `Your ad on ${domain}` },
)

const Receipt: EmailTemplate<ReminderProps> = Object.assign(
  ({ domain }: ReminderProps) => createElement("p", null, `Paid for ${domain}.`),
  { emailType: "receipt" },
)

const accepted: MailerSendResult = { status: "accepted", messageId: "ses-message-id" }

const throttled: MailerSendResult = {
  status: "rejected",
  error: { code: "throttled", message: "Amazon SES throttled the send.", httpStatusCode: 429 },
}

const refused: MailerSendResult = {
  status: "rejected",
  error: { code: "ses-rejected", message: "Amazon SES refused the email.", httpStatusCode: 400 },
}

// Keeps delivery rows in memory and applies each update only on a matching version.
function createMemoryStore(): EmailDeliveryStore {
  const rows = new Map<string, EmailDeliveryRecord>()
  let nextId = 1

  return {
    async create(data) {
      if ([...rows.values()].some(row => row.dedupeKey === data.dedupeKey)) {
        return
      }

      const row = {
        ...data,
        id: `delivery_${nextId++}`,
        providerMessageId: null,
        attempts: 0,
        error: null,
        sentAt: null,
      }
      rows.set(row.id, row)

      return { ...row }
    },
    async find(dedupeKey) {
      const row = [...rows.values()].find(row => row.dedupeKey === dedupeKey)

      return row && { ...row }
    },
    async update(id, expected, data) {
      const row = rows.get(id)

      if (!row || row.status !== expected.status || row.attempts !== expected.attempts) {
        return false
      }

      rows.set(id, { ...row, ...data })

      return true
    },
    async prune() {
      return 0
    },
  }
}

describe("createEmailQueue", () => {
  let sent: QueuedEmailMessage[]
  let results: MailerSendResult[]
  let effects: string[]
  let delivery: ReturnType<typeof createEmailDelivery<QueuedEmailMessage>>

  function createTestQueue(options: Partial<EmailQueueOptions<ReminderContext>> = {}) {
    return createEmailQueue<ReminderContext>({
      templates: [Reminder, Receipt],
      delivery,
      logger: { error: () => {} },
      onSent: email => {
        effects.push(`sent:${email.context?.subscriptionId}`)
      },
      ...options,
    })
  }

  function createReminderJob() {
    return createTestQueue().createJob(
      Reminder,
      { domain: "example.net" },
      {
        to: { email: "Lukasz@Example.net", name: "Łukasz" },
        occasion: "sub_1-2026-11-30",
        context: { subscriptionId: "sub_1" },
      },
    )
  }

  beforeEach(() => {
    sent = []
    results = []
    effects = []
    delivery = createEmailDelivery({
      mailer: {
        async trySend(message: QueuedEmailMessage) {
          sent.push(message)
          return results.shift() ?? accepted
        },
      },
      store: createMemoryStore(),
    })
  })

  describe("happy paths", () => {
    it("builds the job payload from the template and the occasion", () => {
      expect(createReminderJob()).toEqual({
        type: "ad-reminder",
        props: { domain: "example.net" },
        to: { email: "Lukasz@Example.net", name: "Łukasz" },
        subject: "Your ad on example.net",
        dedupeKey: "ad-reminder:sub_1-2026-11-30:lukasz@example.net",
        context: { subscriptionId: "sub_1" },
      })
    })

    it("renders the template in the job and sends it through the delivery table", async () => {
      const outcome = await createTestQueue().handle(createReminderJob())

      expect(outcome?.status).toBe("sent")
      expect(sent).toHaveLength(1)
      expect(sent[0]).toMatchObject({
        to: { email: "Lukasz@Example.net", name: "Łukasz" },
        subject: "Your ad on example.net",
        tags: { type: "ad-reminder" },
      })
      expect(sent[0]?.react.props).toEqual({ domain: "example.net" })
    })

    it("runs onSent once the email is sent", async () => {
      await createTestQueue().handle(createReminderJob())

      expect(effects).toEqual(["sent:sub_1"])
    })

    it("enqueues the job with the retry options", async () => {
      const calls: [string, object, object][] = []
      const boss = {
        async send(name: string, data: object, options: object) {
          calls.push([name, data, options])
          return "job_1"
        },
      }
      const queue = createTestQueue()

      const id = await queue.enqueue(
        boss,
        Receipt,
        { domain: "example.net" },
        {
          to: "lukasz@example.net",
          dedupeKey: "receipt-in_1",
          subject: "Your receipt",
        },
      )

      expect(id).toBe("job_1")
      expect(calls).toEqual([
        [
          "email.send",
          {
            type: "receipt",
            props: { domain: "example.net" },
            to: "lukasz@example.net",
            subject: "Your receipt",
            dedupeKey: "receipt-in_1",
          },
          queue.retryOptions,
        ],
      ])
    })

    it("takes a pg-boss instance as the sender", () => {
      // Type-checks only when `PgBoss` fits `EmailQueueSender`.
      function toSender(boss: PgBoss): EmailQueueSender {
        return boss
      }

      expect(toSender).toBeFunction()
    })

    it("creates the queue and starts a worker that sends each job", async () => {
      const calls: string[] = []
      let handler: ((jobs: { data: unknown }[]) => Promise<void>) | undefined
      let workOptions: object | undefined
      const boss = {
        async getQueue() {
          return null
        },
        async createQueue(name: string) {
          calls.push(`create:${name}`)
        },
        async updateQueue(name: string) {
          calls.push(`update:${name}`)
        },
        async work(name: string, options: object, work: typeof handler) {
          calls.push(`work:${name}`)
          workOptions = options
          handler = work
          return "worker_1"
        },
      }

      const workerId = await createTestQueue().work(boss as never, { pollingIntervalSeconds: 1 })
      await handler?.([{ data: createReminderJob() }])

      expect(workerId).toBe("worker_1")
      expect(calls).toEqual(["create:email.send", "work:email.send"])
      expect(workOptions).toEqual({
        pollingIntervalSeconds: 1,
        batchSize: 1,
        includeMetadata: true,
      })
      expect(sent).toHaveLength(1)
    })

    it("sends through the send hook when it returns an outcome", async () => {
      const routed: string[] = []
      const queue = createTestQueue({
        send: (email, content) => {
          routed.push(`${email.userId}:${content.subject}`)
          return Promise.resolve({ status: "sent" })
        },
      })
      const job = { ...createReminderJob(), userId: "user_1" }

      const outcome = await queue.handle(job)

      expect(outcome?.status).toBe("sent")
      expect(routed).toEqual(["user_1:Your ad on example.net"])
      expect(sent).toEqual([])
    })
  })

  describe("sad paths", () => {
    it("throws an EmailRetryError for a retryable failure and skips onSent", async () => {
      results = [throttled]

      const handled = createTestQueue().handle(createReminderJob())

      expect(handled).rejects.toThrow(EmailRetryError)
      expect(handled).rejects.toThrow("The ad-reminder email will be retried: throttled.")
      await handled.catch(() => {})
      expect(effects).toEqual([])
    })

    it("carries a thrown cause on the EmailRetryError", async () => {
      const cause = new Error("SES timed out")
      const queue = createTestQueue({
        send: () => Promise.resolve({ status: "retry", error: { code: "channel-error" }, cause }),
      })

      const error = await queue.handle(createReminderJob()).catch((error: unknown) => error)

      expect(error).toBeInstanceOf(EmailRetryError)
      expect((error as EmailRetryError).cause).toBe(cause)
      expect((error as EmailRetryError).message).toBe(
        "The ad-reminder email will be retried: channel-error (SES timed out).",
      )
    })

    it("completes a final refusal, runs onFailed and never onSent", async () => {
      results = [refused]
      const failures: EmailSendOutcome[] = []
      const queue = createTestQueue({ onFailed: (_email, outcome) => void failures.push(outcome) })

      const outcome = await queue.handle(createReminderJob())

      expect(outcome?.status).toBe("failed")
      expect(failures).toEqual([outcome as EmailSendOutcome])
      expect(effects).toEqual([])
    })

    it("runs onFailed instead of onRetry when the last attempt resolves retry", async () => {
      results = [throttled]
      const calls: string[] = []
      const queue = createTestQueue({
        onFailed: (_email, outcome) => void calls.push(`failed:${outcome.error?.code}`),
        onRetry: () => void calls.push("retry"),
      })

      const handled = queue.handle(createReminderJob(), { isFinalAttempt: true })

      expect(handled).rejects.toThrow(EmailRetryError)
      await handled.catch(() => {})
      expect(calls).toEqual(["failed:throttled"])
    })

    it("marks the last attempt from the job's retry count", async () => {
      results = [throttled, throttled]
      const calls: string[] = []
      const queue = createTestQueue({
        onFailed: () => void calls.push("failed"),
        onRetry: () => void calls.push("retry"),
      })
      const data = createReminderJob()

      await queue.handler([{ data, retryCount: 5, retryLimit: 6 }]).catch(() => {})
      await queue.handler([{ data, retryCount: 6, retryLimit: 6 }]).catch(() => {})

      expect(calls).toEqual(["retry", "failed"])
    })

    it("logs a throw from onFailed and completes, so a refusal is never sent again", async () => {
      results = [refused]
      const errors: string[] = []
      const queue = createTestQueue({
        onFailed: () => {
          throw new Error("Logger is down")
        },
        logger: { error: message => void errors.push(message) },
      })

      const outcome = await queue.handle(createReminderJob())

      expect(outcome?.status).toBe("failed")
      expect(errors).toEqual(["Email refused, not retrying", "Email onFailed hook failed"])
    })

    it("never runs onSent for a skipped email", async () => {
      const queue = createTestQueue({ send: () => Promise.resolve({ status: "skipped" }) })

      await queue.handle(createReminderJob())

      expect(effects).toEqual([])
    })

    it("throws for a template the queue does not send", () => {
      const Other = Object.assign(() => createElement("p"), { emailType: "other" })

      expect(() =>
        createTestQueue().createJob(Other, {}, { to: "a@example.net", dedupeKey: "other-1" }),
      ).toThrow("The other email is not one the queue sends.")
    })

    it("throws for an email without a subject", () => {
      expect(() =>
        createTestQueue().createJob(
          Receipt,
          { domain: "example.net" },
          { to: "a@example.net", dedupeKey: "receipt-1" },
        ),
      ).toThrow("The receipt email needs a subject.")
    })

    it("throws for an email without an occasion or a dedupe key", () => {
      const options = { to: "a@example.net" } as never

      expect(() =>
        createTestQueue().createJob(Reminder, { domain: "example.net" }, options),
      ).toThrow("The ad-reminder email needs an occasion or a dedupeKey.")
    })

    it("throws for a job whose type no template has, so a newer release can retry it", () => {
      const job = { ...createReminderJob(), type: "renamed" }

      expect(createTestQueue().handle(job)).rejects.toThrow(
        'No email template has the type "renamed".',
      )
    })

    it("logs and completes a job that holds no queued email, since a retry cannot fix it", async () => {
      const errors: string[] = []
      const queue = createTestQueue({ logger: { error: message => void errors.push(message) } })

      const outcome = await queue.handle({ type: "ad-reminder" })

      expect(outcome).toBeUndefined()
      expect(errors).toEqual(["Email job holds no queued email"])
      expect(sent).toEqual([])
    })

    it("throws for two templates with the same type", () => {
      expect(() => createTestQueue({ templates: [Reminder, Reminder] })).toThrow(
        'Two email templates have the type "ad-reminder".',
      )
    })
  })

  describe("edge cases", () => {
    it("sends once when the same job runs twice, and runs onSent on both runs", async () => {
      const queue = createTestQueue()
      const job = createReminderJob()

      const first = await queue.handle(job)
      const second = await queue.handle(job)

      expect(first?.status).toBe("sent")
      expect(second?.status).toBe("duplicate")
      expect(sent).toHaveLength(1)
      expect(effects).toEqual(["sent:sub_1", "sent:sub_1"])
    })

    it("never runs onSent for a duplicate of a skipped row", async () => {
      const queue = createTestQueue()
      const job = createReminderJob()
      await delivery.skip({
        type: job.type,
        dedupeKey: job.dedupeKey,
        to: job.to,
        reason: "preference-disabled",
      })

      const outcome = await queue.handle(job)

      expect(outcome?.status).toBe("duplicate")
      expect(effects).toEqual([])
    })

    it("sends after a retry on the next run", async () => {
      results = [throttled]
      const queue = createTestQueue()
      const job = createReminderJob()

      await queue.handle(job).catch(() => {})
      const outcome = await queue.handle(job)

      expect(outcome?.status).toBe("sent")
      expect(sent).toHaveLength(2)
      expect(effects).toEqual(["sent:sub_1"])
    })

    it("runs onRetry before throwing, with the outcome", async () => {
      const retries: string[] = []
      const queue = createTestQueue({
        send: () => Promise.resolve({ status: "retry", error: { code: "channel-error" } }),
        onRetry: (_email, outcome) => void retries.push(outcome.error?.code ?? ""),
      })

      await queue.handle(createReminderJob()).catch(() => {})

      expect(retries).toEqual(["channel-error"])
    })

    it("names a retry with no error code as in flight", () => {
      const queue = createTestQueue({ send: () => Promise.resolve({ status: "retry" }) })

      expect(queue.handle(createReminderJob())).rejects.toThrow("in-flight")
    })

    it("updates an existing queue so changed retry options apply", async () => {
      const calls: string[] = []
      const boss = {
        async getQueue() {
          return { name: "email.send" }
        },
        async createQueue() {
          calls.push("create")
        },
        async updateQueue(_name: string, options: object) {
          calls.push(`update:${JSON.stringify(options)}`)
        },
        async work() {
          return "worker_1"
        },
      }

      await createTestQueue({ name: "email.send.v2" }).work(boss as never)

      expect(calls).toEqual([
        'update:{"retryLimit":6,"retryDelay":60,"retryBackoff":true,"expireInSeconds":900}',
      ])
    })
  })

  describe("logging", () => {
    function createLoggedQueue(options: Partial<EmailQueueOptions<ReminderContext>> = {}) {
      const logs: [string, Record<string, unknown>][] = []
      const queue = createTestQueue({
        logger: { error: (message, details) => void logs.push([message, details]) },
        ...options,
      })

      return { queue, logs }
    }

    it("logs a refusal with its code, apart from exhausted retries", async () => {
      results = [refused]
      const { queue, logs } = createLoggedQueue()

      await queue.handle(createReminderJob())

      expect(logs).toEqual([
        [
          "Email refused, not retrying",
          { queue: "email.send", type: "ad-reminder", code: "ses-rejected" },
        ],
      ])
    })

    it("logs exhausted retries on the last attempt only", async () => {
      results = [throttled, throttled]
      const { queue, logs } = createLoggedQueue()
      const job = createReminderJob()

      await queue.handle(job).catch(() => {})
      await queue.handle(job, { isFinalAttempt: true }).catch(() => {})

      expect(logs).toEqual([
        [
          "Email retries exhausted",
          { queue: "email.send", type: "ad-reminder", code: "throttled" },
        ],
      ])
    })

    it("logs a retry with a cause, such as a channel that threw, under err", async () => {
      const cause = new Error("Connection lost")
      const { queue, logs } = createLoggedQueue({
        send: () => Promise.resolve({ status: "retry", error: { code: "channel-error" }, cause }),
      })

      await queue.handle(createReminderJob()).catch(() => {})

      expect(logs).toEqual([
        [
          "Email send threw, retrying",
          { queue: "email.send", type: "ad-reminder", code: "channel-error", err: cause },
        ],
      ])
    })

    it("logs a throw from onFailed under err", async () => {
      results = [refused]
      const error = new Error("Hook failed")
      const { queue, logs } = createLoggedQueue({
        onFailed: () => {
          throw error
        },
      })

      await queue.handle(createReminderJob())

      expect(logs[1]).toEqual([
        "Email onFailed hook failed",
        { queue: "email.send", type: "ad-reminder", err: error },
      ])
    })

    it("logs no outcome with logOutcomes off, so hooks that still log are not doubled", async () => {
      results = [refused]
      const { queue, logs } = createLoggedQueue({ logOutcomes: false })

      await queue.handle(createReminderJob())

      expect(logs).toEqual([])
    })

    it("still logs a job that holds no queued email with logOutcomes off", async () => {
      const { queue, logs } = createLoggedQueue({ logOutcomes: false })

      await queue.handle({ type: "ad-reminder" })

      expect(logs.map(([message]) => message)).toEqual(["Email job holds no queued email"])
    })

    it("logs nothing for a sent email", async () => {
      const { queue, logs } = createLoggedQueue()

      await queue.handle(createReminderJob())

      expect(logs).toEqual([])
    })
  })

  describe("payloads and templates", () => {
    it("returns the template for an email type, and undefined for an unknown one", () => {
      const queue = createTestQueue()

      expect(queue.getTemplate("ad-reminder")).toBe(Reminder as EmailTemplate<never>)
      expect(queue.getTemplate("renamed")).toBeUndefined()
    })

    it("reads each payload through readPayload before checking it", async () => {
      const queue = createTestQueue({
        readPayload: (data, { getTemplate }) => {
          const { type, props } = data as { type: string; props: ReminderProps }
          const subject = getTemplate(type)?.subject?.(props as never)

          return { ...(data as object), subject }
        },
      })
      const { subject: _subject, ...legacy } = createReminderJob()

      const outcome = await queue.handle(legacy)

      expect(outcome?.status).toBe("sent")
      expect(sent[0]?.subject).toBe("Your ad on example.net")
    })
  })

  describe("work", () => {
    function createBoss(queue: object | null = null) {
      const calls: [string, object?][] = []
      let handler: ((jobs: object[]) => Promise<void>) | undefined
      const boss = {
        async getQueue() {
          return queue
        },
        async createQueue(_name: string, options: object) {
          calls.push(["create", options])
        },
        async updateQueue(_name: string, options: object) {
          calls.push(["update", options])
        },
        async work(_name: string, options: object, work: typeof handler) {
          calls.push(["work", options])
          handler = work
          return "worker_1"
        },
      }

      return { boss: boss as never, calls, run: (jobs: object[]) => handler?.(jobs) }
    }

    it("passes queue settings such as heartbeatSeconds to createQueue and updateQueue", async () => {
      const created = createBoss()
      const updated = createBoss({ name: "email.send" })
      const queue = createTestQueue({ queue: { heartbeatSeconds: 30 } })

      await queue.work(created.boss)
      await queue.work(updated.boss)

      expect(created.calls[0]).toEqual(["create", { heartbeatSeconds: 30, ...queue.retryOptions }])
      expect(updated.calls[0]).toEqual(["update", { heartbeatSeconds: 30, ...queue.retryOptions }])
    })

    it("throws for a retentionSeconds that a waiting retry could outlast", () => {
      expect(() => createTestQueue({ queue: { retentionSeconds: 3600 } })).toThrow(
        "The email queue's retentionSeconds (3600) must exceed its longest retry window (7560 seconds).",
      )
    })

    it("takes a retentionSeconds longer than the longest retry window", () => {
      const queue = createTestQueue({ queue: { retentionSeconds: 14 * 24 * 60 * 60 } })

      expect(queue.retryWindow.maxMs).toBe(7_560_000)
    })

    it("keeps the retry options over a queue setting that names one", async () => {
      const { boss, calls } = createBoss()
      const settings = { heartbeatSeconds: 30, retryLimit: 1 } as never
      const queue = createTestQueue({ queue: settings })

      await queue.work(boss)

      expect(calls[0]?.[1]).toMatchObject({ retryLimit: 6 })
    })

    it("keeps one job per batch whatever the worker options say", async () => {
      const { boss, calls } = createBoss()

      await createTestQueue().work(boss, { batchSize: 5 } as never)

      expect(calls[1]?.[1]).toMatchObject({ batchSize: 1, includeMetadata: true })
    })

    it("wraps each run in wrapRun with the job's metadata", async () => {
      const runs: object[] = []
      const { boss, run } = createBoss()
      const queue = createTestQueue({
        wrapRun: async (send, info) => {
          runs.push(info)
          await send()
        },
      })

      await queue.work(boss)
      await run([{ id: "job_1", data: createReminderJob(), retryCount: 2, retryLimit: 6 }])

      expect(runs).toEqual([
        {
          queue: "email.send",
          jobId: "job_1",
          type: "ad-reminder",
          attempt: 3,
          isFinalAttempt: false,
        },
      ])
      expect(sent).toHaveLength(1)
    })

    it("lets wrapRun see a retry's throw and rethrow it", async () => {
      results = [throttled]
      const errors: unknown[] = []
      const { boss, run } = createBoss()
      const queue = createTestQueue({
        wrapRun: async send => {
          try {
            await send()
          } catch (error) {
            errors.push(error)
            throw error
          }
        },
      })

      await queue.work(boss)
      const result = run([{ data: createReminderJob(), retryCount: 0, retryLimit: 6 }])

      expect(result).rejects.toBeInstanceOf(EmailRetryError)
      await result?.catch(() => {})
      expect(errors).toHaveLength(1)
    })

    it("reads the type in wrapRun's info from the payload readPayload returns", async () => {
      const runs: object[] = []
      const { boss, run } = createBoss()
      const queue = createTestQueue({
        readPayload: data => ({ ...(data as object), type: "ad-reminder" }),
        wrapRun: async (send, info) => {
          runs.push(info)
          await send()
        },
      })

      await queue.work(boss)
      await run([{ data: { ...createReminderJob(), type: "legacy-reminder" } }])

      expect(runs).toEqual([{ queue: "email.send", type: "ad-reminder", isFinalAttempt: false }])
      expect(sent).toHaveLength(1)
    })

    it("throws a readPayload error inside wrapRun, so the wrapper reports it", async () => {
      const errors: unknown[] = []
      const { boss, run } = createBoss()
      const queue = createTestQueue({
        readPayload: () => {
          throw new Error("Unreadable payload")
        },
        wrapRun: async send => {
          try {
            await send()
          } catch (error) {
            errors.push(error)
            throw error
          }
        },
      })

      await queue.work(boss)

      await expect(run([{ data: createReminderJob() }])).rejects.toThrow("Unreadable payload")
      expect(errors).toHaveLength(1)
    })

    it("marks the last attempt in wrapRun's info", async () => {
      const runs: object[] = []
      const { boss, run } = createBoss()
      const queue = createTestQueue({
        wrapRun: async (send, info) => {
          runs.push(info)
          await send()
        },
      })

      await queue.work(boss)
      await run([{ data: { invalid: true }, retryCount: 6, retryLimit: 6 }])

      expect(runs).toEqual([{ queue: "email.send", attempt: 7, isFinalAttempt: true }])
    })
  })
})

describe("createEmailQueueClient", () => {
  it("builds the same job as the queue, without a delivery", () => {
    const client = createEmailQueueClient<ReminderContext>({ templates: [Reminder] })
    const options = { to: "Owner@Example.net", occasion: "sub_1-2026-11-30" }

    expect(client.createJob(Reminder, { domain: "example.net" }, options)).toEqual({
      type: "ad-reminder",
      props: { domain: "example.net" },
      to: "Owner@Example.net",
      subject: "Your ad on example.net",
      dedupeKey: "ad-reminder:sub_1-2026-11-30:owner@example.net",
    })
  })

  it("enqueues on the named queue with the retry options", async () => {
    const calls: [string, object][] = []
    const client = createEmailQueueClient({ name: "email.send.v2", templates: [Reminder] })
    const boss = {
      async send(name: string, _data: object, options: object) {
        calls.push([name, options])
        return "job_1"
      },
    }

    await client.enqueue(
      boss,
      Reminder,
      { domain: "example.net" },
      {
        to: "a@example.net",
        occasion: "sub_1",
      },
    )

    expect(calls).toEqual([["email.send.v2", client.retryOptions]])
  })

  it("formats the dedupe key with formatDedupeKey", () => {
    const client = createEmailQueueClient({
      templates: [Reminder],
      formatDedupeKey: ({ type, occasion, email }) => `${type}-${occasion}-${email.toLowerCase()}`,
    })

    const job = client.createJob(
      Reminder,
      { domain: "example.net" },
      {
        to: { email: "Owner@Example.net", name: "Owner" },
        occasion: "ad_1-1700000000000",
      },
    )

    expect(job.dedupeKey).toBe("ad-reminder-ad_1-1700000000000-owner@example.net")
  })

  it("keeps a dedupeKey as given, without formatDedupeKey", () => {
    const client = createEmailQueueClient({
      templates: [Reminder],
      formatDedupeKey: () => "formatted",
    })

    const job = client.createJob(
      Reminder,
      { domain: "example.net" },
      {
        to: "a@example.net",
        dedupeKey: "kept",
      },
    )

    expect(job.dedupeKey).toBe("kept")
  })

  it("returns the template for an email type", () => {
    const client = createEmailQueueClient({ templates: [Reminder] })

    expect(client.getTemplate("ad-reminder")).toBe(Reminder as EmailTemplate<never>)
  })

  it("throws for two templates with the same type", () => {
    expect(() => createEmailQueueClient({ templates: [Reminder, Reminder] })).toThrow(
      'Two email templates have the type "ad-reminder".',
    )
  })
})

describe("getEmailRetryOptions", () => {
  it("defaults to six retries from a minute, doubling", () => {
    expect(getEmailRetryOptions()).toEqual({
      retryLimit: 6,
      retryDelay: 60,
      retryBackoff: true,
      expireInSeconds: 900,
    })
  })

  it("raises the delay so the shortest window exceeds a longer staleAfterMs", () => {
    // Three retries span at least 7 delays. 30 minutes need a delay above 257 seconds.
    const options = getEmailRetryOptions({ staleAfterMs: 30 * 60 * 1000, retryLimit: 3 })

    expect(options.retryDelay).toBe(258)
    expect(getEmailRetryWindow(options).minMs).toBeGreaterThan(30 * 60 * 1000)
  })

  it("throws for a delay whose shortest window does not exceed staleAfterMs", () => {
    expect(() => getEmailRetryOptions({ retryLimit: 2, retryDelay: 60 })).toThrow(RangeError)
  })

  it("throws for a retry limit below 1", () => {
    expect(() => getEmailRetryOptions({ retryLimit: 0 })).toThrow(RangeError)
  })
})

describe("getEmailRetryWindow", () => {
  it("spans 63 to 126 minutes with the defaults, and 231 minutes at most for a job", () => {
    const window = getEmailRetryWindow(getEmailRetryOptions())

    expect(window).toEqual({
      minMs: 63 * 60 * 1000,
      maxMs: 126 * 60 * 1000,
      maxLifetimeMs: 231 * 60 * 1000,
    })
  })
})

describe("getEmailDedupeKey", () => {
  it("keeps keys apart when a dash moves between the type and the occasion", () => {
    expect(getEmailDedupeKey("ad-approved", "1", "owner@example.net")).not.toBe(
      getEmailDedupeKey("ad", "approved-1", "owner@example.net"),
    )
  })

  it("encodes a colon in the occasion", () => {
    expect(getEmailDedupeKey("receipt", "in:1", "owner@example.net")).toBe(
      "receipt:in%3A1:owner@example.net",
    )
  })

  it("joins the type, the occasion and the address in lower case", () => {
    expect(getEmailDedupeKey("ad-approved", "ad_1-round-2", "Owner@Example.net")).toBe(
      "ad-approved:ad_1-round-2:owner@example.net",
    )
  })

  it("reads the address from a named recipient", () => {
    expect(
      getEmailDedupeKey("ad-approved", "ad_1", { email: "owner@example.net", name: "Ola" }),
    ).toBe("ad-approved:ad_1:owner@example.net")
  })
})
