import { beforeEach, describe, expect, it } from "bun:test"
import type { PgBoss } from "pg-boss"
import { createElement } from "react"
import {
  createEmailDelivery,
  type EmailDeliveryRecord,
  type EmailDeliveryStore,
  type MailerSendResult,
} from "~/index"
import {
  createEmailQueue,
  createEmailQueueClient,
  type EmailQueueSender,
  EmailRetryError,
  type EmailQueueOptions,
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
  let logs: [string, Record<string, unknown>][]
  let delivery: ReturnType<typeof createEmailDelivery<QueuedEmailMessage>>

  function createTestQueue(options: Partial<EmailQueueOptions<ReminderContext>> = {}) {
    return createEmailQueue<ReminderContext>({
      templates: [Reminder, Receipt],
      delivery,
      logger: { error: (message, details) => void logs.push([message, details]) },
      onSent: email => void effects.push(`sent:${email.context?.subscriptionId}`),
      onFailed: (_email, outcome) => void effects.push(`failed:${outcome.error?.code}`),
      onRetry: (_email, outcome) => void effects.push(`retry:${outcome.error?.code}`),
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

  // A pg-boss stand-in that records the queue calls and keeps the worker's handler.
  function createBoss(existing: object | null = null) {
    const calls: [string, object?][] = []
    let handler: ((jobs: object[]) => Promise<void>) | undefined
    const boss = {
      async getQueue() {
        return existing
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

  beforeEach(() => {
    sent = []
    results = []
    effects = []
    logs = []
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
    it("renders the template in the job, sends it once and runs onSent", async () => {
      const outcome = await createTestQueue().handle(createReminderJob())

      expect(outcome?.status).toBe("sent")
      expect(sent).toHaveLength(1)
      expect(sent[0]).toMatchObject({
        to: { email: "Lukasz@Example.net", name: "Łukasz" },
        subject: "Your ad on example.net",
        tags: { type: "ad-reminder" },
      })
      expect(sent[0]?.react.props).toEqual({ domain: "example.net" })
      expect(effects).toEqual(["sent:sub_1"])
      expect(logs).toEqual([])
    })

    it("creates the queue and starts a worker of one job per batch that sends each job", async () => {
      const { boss, calls, run } = createBoss()
      // A queue setting that names a retry option never overrides it.
      const settings = { heartbeatSeconds: 30, retryLimit: 1 } as never
      const queue = createTestQueue({ queue: settings })

      const workerId = await queue.work(boss, { pollingIntervalSeconds: 1, batchSize: 5 } as never)
      await run([{ data: createReminderJob() }])

      expect(workerId).toBe("worker_1")
      expect(calls).toEqual([
        ["create", { heartbeatSeconds: 30, ...queue.retryOptions }],
        ["work", { pollingIntervalSeconds: 1, batchSize: 1, includeMetadata: true }],
      ])
      expect(sent).toHaveLength(1)
    })

    it("updates an existing queue so changed options apply", async () => {
      const { boss, calls } = createBoss({ name: "email.send" })
      const queue = createTestQueue({ queue: { heartbeatSeconds: 30 } })

      await queue.work(boss)

      expect(calls[0]).toEqual(["update", { heartbeatSeconds: 30, ...queue.retryOptions }])
    })

    it("carries a job's topic into the message it sends", async () => {
      const queue = createTestQueue()
      const job = queue.createJob(
        Reminder,
        { domain: "example.net" },
        { to: "reader@example.net", occasion: "sub_1", topic: "reminders" },
      )

      await queue.handle(job)

      expect(job.topic).toBe("reminders")
      expect(sent[0]?.topic).toBe("reminders")
    })

    it("hands the send hook content with the job's topic", async () => {
      const topics: (string | undefined)[] = []
      const queue = createTestQueue({
        send: (_email, content) => {
          topics.push(content.topic)
          return Promise.resolve({ status: "sent" })
        },
      })

      await queue.handle({ ...createReminderJob(), topic: "reminders" })

      expect(topics).toEqual(["reminders"])
    })

    it("sends no topic for a job without one", async () => {
      await createTestQueue().handle(createReminderJob())

      expect(sent[0]).not.toHaveProperty("topic")
    })

    it("sends through the send hook when it returns an outcome", async () => {
      const routed: string[] = []
      const queue = createTestQueue({
        send: (email, content) => {
          routed.push(`${email.userId}:${content.subject}`)
          return Promise.resolve({ status: "sent" })
        },
      })

      const outcome = await queue.handle({ ...createReminderJob(), userId: "user_1" })

      expect(outcome?.status).toBe("sent")
      expect(routed).toEqual(["user_1:Your ad on example.net"])
      expect(sent).toEqual([])
    })
  })

  describe("sad paths", () => {
    it("throws an EmailRetryError for a retryable failure and runs only onRetry", async () => {
      results = [throttled]

      const handled = createTestQueue().handle(createReminderJob())

      await expect(handled).rejects.toThrow("The ad-reminder email will be retried: throttled.")
      expect(effects).toEqual(["retry:throttled"])
      expect(logs).toEqual([])
    })

    it("names a retry with no error code as in flight", async () => {
      const queue = createTestQueue({ send: () => Promise.resolve({ status: "retry" }) })

      await expect(queue.handle(createReminderJob())).rejects.toThrow(
        "The ad-reminder email will be retried: in-flight.",
      )
    })

    it("carries and logs the cause of a retry, such as a channel that threw", async () => {
      const cause = new Error("SES timed out")
      const queue = createTestQueue({
        send: () => Promise.resolve({ status: "retry", error: { code: "channel-error" }, cause }),
      })

      const error = await queue.handle(createReminderJob()).catch((error: unknown) => error)

      expect((error as EmailRetryError).cause).toBe(cause)
      expect((error as EmailRetryError).message).toBe(
        "The ad-reminder email will be retried: channel-error (SES timed out).",
      )
      expect(logs).toEqual([
        [
          "Email send threw, retrying",
          { queue: "email.send", type: "ad-reminder", code: "channel-error", err: cause },
        ],
      ])
    })

    it("completes a refusal, runs onFailed and logs it", async () => {
      results = [refused]

      const outcome = await createTestQueue().handle(createReminderJob())

      expect(outcome?.status).toBe("failed")
      expect(effects).toEqual(["failed:ses-rejected"])
      expect(logs).toEqual([
        [
          "Email refused, not retrying",
          { queue: "email.send", type: "ad-reminder", code: "ses-rejected" },
        ],
      ])
    })

    it("runs onFailed instead of onRetry on the job's last attempt", async () => {
      results = [throttled, throttled]
      const queue = createTestQueue()
      const data = createReminderJob()

      await queue.handler([{ data, retryCount: 5, retryLimit: 6 }]).catch(() => {})
      await queue.handler([{ data, retryCount: 6, retryLimit: 6 }]).catch(() => {})

      expect(effects).toEqual(["retry:throttled", "failed:throttled"])
      expect(logs).toEqual([
        [
          "Email retries exhausted",
          { queue: "email.send", type: "ad-reminder", code: "throttled" },
        ],
      ])
    })

    it("logs a throw from onFailed and completes, so a refusal is never sent again", async () => {
      results = [refused]
      const error = new Error("Hook failed")
      const queue = createTestQueue({
        onFailed: () => {
          throw error
        },
      })

      const outcome = await queue.handle(createReminderJob())

      expect(outcome?.status).toBe("failed")
      expect(logs[1]).toEqual([
        "Email onFailed hook failed",
        { queue: "email.send", type: "ad-reminder", err: error },
      ])
    })

    it("logs and completes a job that holds no queued email, even with logOutcomes off", async () => {
      const outcome = await createTestQueue({ logOutcomes: false }).handle({ type: "ad-reminder" })

      expect(outcome).toBeUndefined()
      expect(logs).toEqual([["Email job holds no queued email", { queue: "email.send" }]])
      expect(sent).toEqual([])
    })

    it("logs and completes a job whose topic is not a string", async () => {
      const outcome = await createTestQueue().handle({ ...createReminderJob(), topic: 7 })

      expect(outcome).toBeUndefined()
      expect(logs).toEqual([["Email job holds no queued email", { queue: "email.send" }]])
      expect(sent).toEqual([])
    })

    it("throws for a job whose type no template has, so a newer release can retry it", async () => {
      const job = { ...createReminderJob(), type: "renamed" }

      await expect(createTestQueue().handle(job)).rejects.toThrow(
        'No email template has the type "renamed".',
      )
    })

    it("throws for a retentionSeconds that a waiting retry could outlast", () => {
      expect(() => createTestQueue({ queue: { retentionSeconds: 3600 } })).toThrow(
        "The email queue's retentionSeconds (3600) must exceed its longest retry window (7560 seconds).",
      )
    })
  })

  describe("edge cases", () => {
    it("sends once when the same job runs twice, and runs onSent on both runs", async () => {
      const queue = createTestQueue()
      const job = createReminderJob()

      const first = await queue.handle(job)
      const second = await queue.handle(job)

      expect([first?.status, second?.status]).toEqual(["sent", "duplicate"])
      expect(sent).toHaveLength(1)
      expect(effects).toEqual(["sent:sub_1", "sent:sub_1"])
    })

    it("sends on the run after a retry", async () => {
      results = [throttled]
      const queue = createTestQueue()
      const job = createReminderJob()

      await queue.handle(job).catch(() => {})
      const outcome = await queue.handle(job)

      expect(outcome?.status).toBe("sent")
      expect(effects).toEqual(["retry:throttled", "sent:sub_1"])
    })

    it("never runs onSent for a skipped email or a duplicate of a skipped row", async () => {
      const job = createReminderJob()
      await delivery.skip({ ...job, reason: "preference-disabled" })

      const duplicate = await createTestQueue().handle(job)
      const skipped = await createTestQueue({
        send: () => Promise.resolve({ status: "skipped" }),
      }).handle(job)

      expect([duplicate?.status, skipped?.status]).toEqual(["duplicate", "skipped"])
      expect(effects).toEqual([])
    })

    it("never runs onSent for an email the transport took and skipped", async () => {
      results = [{ status: "accepted", messageId: "chute-message-id", skipReason: "unsubscribed" }]

      const outcome = await createTestQueue().handle(createReminderJob())

      expect(outcome?.status).toBe("skipped")
      expect(effects).toEqual([])
    })

    it("logs no outcome with logOutcomes off, so hooks that still log are not doubled", async () => {
      results = [refused]

      await createTestQueue({ logOutcomes: false }).handle(createReminderJob())

      expect(logs).toEqual([])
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
      await run([{ data: { invalid: true }, retryCount: 6, retryLimit: 6 }])

      expect(runs).toEqual([
        {
          queue: "email.send",
          jobId: "job_1",
          type: "ad-reminder",
          attempt: 3,
          isFinalAttempt: false,
        },
        { queue: "email.send", attempt: 7, isFinalAttempt: true },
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

      await expect(run([{ data: createReminderJob() }])).rejects.toBeInstanceOf(EmailRetryError)
      expect(errors).toHaveLength(1)
    })
  })
})

describe("createEmailQueueClient", () => {
  describe("happy paths", () => {
    it("enqueues the job on the named queue with the retry options", async () => {
      const calls: [string, object, object][] = []
      const boss = {
        async send(name: string, data: object, options: object) {
          calls.push([name, data, options])
          return "job_1"
        },
      }
      const client = createEmailQueueClient<ReminderContext>({
        name: "email.send.v2",
        templates: [Reminder],
      })

      const id = await client.enqueue(
        boss,
        Reminder,
        { domain: "example.net" },
        {
          to: { email: "Owner@Example.net", name: "Owner" },
          occasion: "sub_1-2026-11-30",
          context: { subscriptionId: "sub_1" },
        },
      )

      expect(id).toBe("job_1")
      expect(calls).toEqual([
        [
          "email.send.v2",
          {
            type: "ad-reminder",
            props: { domain: "example.net" },
            to: { email: "Owner@Example.net", name: "Owner" },
            subject: "Your ad on example.net",
            dedupeKey: "ad-reminder:sub_1-2026-11-30:owner@example.net",
            context: { subscriptionId: "sub_1" },
          },
          client.retryOptions,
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

    it("defaults to six retries a minute apart, over 63 to 126 minutes", () => {
      const client = createEmailQueueClient({ templates: [Reminder] })

      expect(client.retryOptions).toEqual({
        retryLimit: 6,
        retryDelay: 60,
        retryBackoff: true,
        expireInSeconds: 900,
      })
      expect(client.retryWindow).toEqual({
        minMs: 63 * 60 * 1000,
        maxMs: 126 * 60 * 1000,
        maxLifetimeMs: 231 * 60 * 1000,
      })
    })

    it("raises the delay so the shortest window exceeds a longer staleAfterMs", () => {
      // Three retries span at least 7 delays. 30 minutes need a delay above 257 seconds.
      const client = createEmailQueueClient({
        templates: [Reminder],
        retry: { staleAfterMs: 30 * 60 * 1000, retryLimit: 3 },
      })

      expect(client.retryOptions.retryDelay).toBe(258)
      expect(client.retryWindow.minMs).toBeGreaterThan(30 * 60 * 1000)
    })
  })

  describe("sad paths", () => {
    const client = createEmailQueueClient({ templates: [Reminder, Receipt] })
    const Other = Object.assign(() => createElement("p"), { emailType: "other" })

    it.each([
      [
        Other,
        { to: "a@example.net", dedupeKey: "other-1" },
        "The other email is not one the queue sends.",
      ],
      [
        Receipt,
        { to: "a@example.net", dedupeKey: "receipt-1" },
        "The receipt email needs a subject.",
      ],
      [
        Reminder,
        { to: "a@example.net" },
        "The ad-reminder email needs an occasion or a dedupeKey.",
      ],
    ] as const)("throws for an email the queue cannot build: %#", (template, options, message) => {
      expect(() =>
        client.createJob(
          template as EmailTemplate<object>,
          { domain: "example.net" },
          options as never,
        ),
      ).toThrow(message)
    })

    it.each([[{ retryLimit: 2, retryDelay: 60 }], [{ retryLimit: 0 }]])(
      "throws a RangeError for retry options that cannot outlast staleAfterMs: %j",
      retry => {
        expect(() => createEmailQueueClient({ templates: [Reminder], retry })).toThrow(RangeError)
      },
    )

    it("throws for two templates with the same type", () => {
      expect(() => createEmailQueueClient({ templates: [Reminder, Reminder] })).toThrow(
        'Two email templates have the type "ad-reminder".',
      )
    })
  })

  describe("edge cases", () => {
    const client = createEmailQueueClient({ templates: [Reminder] })

    function getDedupeKey(occasion: string): string {
      const options = { to: "owner@example.net", occasion }

      return client.createJob(Reminder, { domain: "example.net" }, options).dedupeKey
    }

    it("encodes the occasion, so a colon in it never joins two keys", () => {
      expect(getDedupeKey("in:1")).toBe("ad-reminder:in%3A1:owner@example.net")
    })

    it("builds keys with formatDedupeKey and keeps a given dedupeKey as it is", () => {
      const formatted = createEmailQueueClient({
        templates: [Reminder],
        formatDedupeKey: ({ type, occasion, email }) =>
          `${type}-${occasion}-${email.toLowerCase()}`,
      })
      const props = { domain: "example.net" }

      expect(
        formatted.createJob(Reminder, props, {
          to: { email: "Owner@Example.net", name: "Owner" },
          occasion: "ad_1-1700000000000",
        }).dedupeKey,
      ).toBe("ad-reminder-ad_1-1700000000000-owner@example.net")
      expect(
        formatted.createJob(Reminder, props, { to: "a@example.net", dedupeKey: "kept" }).dedupeKey,
      ).toBe("kept")
    })
  })
})
