import { beforeEach, describe, expect, it } from "bun:test"
import {
  createEmailDelivery,
  type EmailDeliveryRecord,
  type EmailDeliveryStore,
  type EmailSendOutcome,
  type MailerSendResult,
} from "@underpin/email"
import {
  createEmailQueue,
  type QueuedEmail,
  type QueuedEmailContent,
  type QueuedEmailMessage,
} from "@underpin/email/pg-boss"
import type { EmailTemplate } from "@underpin/email/react"
import { createElement } from "react"
import {
  createEmailChannel,
  createNotifications,
  type NotificationOutcome,
  type NotificationPreference,
} from "~/index"
import { createEmailQueueNotifications } from "~/pg-boss"

interface ReminderProps {
  domain: string
}

interface JobContext {
  workspaceId?: string
}

const Reminder: EmailTemplate<ReminderProps> = Object.assign(
  ({ domain }: ReminderProps) => createElement("p", null, `Submit your ad for ${domain}.`),
  { emailType: "ad-reminder", subject: ({ domain }: ReminderProps) => `Your ad on ${domain}` },
)

const Receipt: EmailTemplate<ReminderProps> = Object.assign(
  ({ domain }: ReminderProps) => createElement("p", null, `Paid for ${domain}.`),
  { emailType: "receipt", subject: () => "Your receipt" },
)

const categories = [
  {
    id: "reminders",
    label: "Reminders",
    description: "Nudges about ads that need you.",
    defaultEnabled: true,
    unsubscribable: true,
  },
  {
    id: "billing",
    label: "Billing",
    description: "Receipts.",
    defaultEnabled: true,
    unsubscribable: false,
  },
] as const

function createMemoryDeliveryStore(rows: EmailDeliveryRecord[]): EmailDeliveryStore {
  return {
    async create(data) {
      if (rows.some(row => row.dedupeKey === data.dedupeKey)) {
        return
      }

      const row = {
        ...data,
        id: `delivery_${rows.length + 1}`,
        providerMessageId: null,
        attempts: 0,
        error: null,
        sentAt: null,
      }
      rows.push(row)

      return { ...row }
    },
    async find(dedupeKey) {
      const row = rows.find(row => row.dedupeKey === dedupeKey)

      return row && { ...row }
    },
    async update(id, expected, data) {
      const row = rows.find(row => row.id === id)

      if (!row || row.status !== expected.status || row.attempts !== expected.attempts) {
        return false
      }

      Object.assign(row, data)

      return true
    },
    async prune() {
      return 0
    },
  }
}

describe("createEmailQueueNotifications", () => {
  let sent: QueuedEmailMessage[]
  let results: MailerSendResult[]
  let deliveries: EmailDeliveryRecord[]
  let preferences: NotificationPreference[]
  let effects: string[]

  function createTestQueue() {
    const delivery = createEmailDelivery({
      mailer: {
        async trySend(message: QueuedEmailMessage) {
          sent.push(message)
          return results.shift() ?? { status: "accepted", messageId: "ses-message-id" }
        },
      },
      store: createMemoryDeliveryStore(deliveries),
    })
    const notifications = createNotifications({
      categories,
      channels: { email: createEmailChannel(delivery) },
      preferences: {
        list: async () => preferences,
        set: async (_userId, preference) => void preferences.push(preference),
      },
      unsubscribe: {
        secret: "test-secret-with-at-least-32-characters",
        url: "https://app.example.com/api/unsubscribe",
      },
    })
    const queueNotifications = createEmailQueueNotifications(notifications, {
      templates: { "ad-reminder": "reminders" },
      content: (content, links, email) => ({
        ...content,
        subject: `${content.subject} [${links.preferencesUrl ?? "no page"}] ${email.userId}`,
      }),
      preferencesUrl: (email: QueuedEmail<JobContext>) =>
        email.context?.workspaceId && `https://app.example.com/${email.context.workspaceId}`,
    })
    const queue = createEmailQueue<JobContext>({
      templates: [Reminder, Receipt],
      delivery,
      send: queueNotifications.send,
      onSent: email => void effects.push(`sent:${email.type}`),
      logger: { error: () => {} },
    })

    return { queue, queueNotifications }
  }

  function createReminderJob(options: { userId?: string; workspaceId?: string } = {}) {
    const { queue } = createTestQueue()

    return queue.createJob(
      Reminder,
      { domain: "example.net" },
      {
        to: { email: "owner@example.net", name: "Owner" },
        occasion: "sub_1",
        ...(options.userId && { userId: options.userId }),
        context: { workspaceId: options.workspaceId },
      },
    )
  }

  beforeEach(() => {
    sent = []
    results = []
    deliveries = []
    preferences = []
    effects = []
  })

  describe("happy paths", () => {
    it("sends a listed template through notify, with the one-click headers", async () => {
      const { queue } = createTestQueue()

      const outcome = await queue.handle(createReminderJob({ userId: "user_1" }))

      expect(outcome?.status).toBe("sent")
      expect(sent[0]?.to).toEqual({ email: "owner@example.net", name: "Owner" })
      expect(Object.keys(sent[0] as object)).toContain("headers")
      expect(deliveries[0]?.dedupeKey).toBe("email:ad-reminder:sub_1:owner@example.net")
      expect(effects).toEqual(["sent:ad-reminder"])
    })

    it("links the job's preferences page with a token, through content", async () => {
      const { queue } = createTestQueue()

      await queue.handle(createReminderJob({ userId: "user_1", workspaceId: "ws_1" }))

      expect(sent[0]?.subject).toStartWith(
        "Your ad on example.net [https://app.example.com/ws_1?token=",
      )
      expect(sent[0]?.subject).toEndWith("] user_1")
    })

    it("links no preferences page when preferencesUrl returns undefined", async () => {
      const { queue } = createTestQueue()

      await queue.handle(createReminderJob({ userId: "user_1" }))

      expect(sent[0]?.subject).toBe("Your ad on example.net [no page] user_1")
    })

    it("leaves a template it does not list to the queue's delivery", async () => {
      const { queue } = createTestQueue()
      const job = queue.createJob(
        Receipt,
        { domain: "example.net" },
        { to: "owner@example.net", dedupeKey: "receipt-in_1" },
      )

      const outcome = await queue.handle(job)

      expect(outcome?.status).toBe("sent")
      expect(deliveries[0]?.dedupeKey).toBe("receipt-in_1")
      expect(sent[0]?.subject).toBe("Your receipt")
    })

    it("returns the notification type of each listed template", () => {
      const { queueNotifications } = createTestQueue()

      expect([...queueNotifications.types.keys()]).toEqual(["ad-reminder"])
      expect(queueNotifications.types.get("ad-reminder")?.category).toBe("reminders")
    })
  })

  describe("sad paths", () => {
    it("fails a listed job without a userId, so it completes and is logged", async () => {
      const { queueNotifications } = createTestQueue()
      const content = { subject: "Hi", react: createElement("p"), tags: { type: "ad-reminder" } }

      const outcome = await queueNotifications.send(createReminderJob(), content)

      expect(outcome).toEqual({ status: "failed", error: { code: "missing-user-id" } })
      expect(sent).toEqual([])
    })

    it("skips a job whose reader turned the category off, and never runs onSent", async () => {
      preferences = [{ category: "reminders", channel: "email", scope: "", enabled: false }]
      const { queue } = createTestQueue()

      const outcome = await queue.handle(createReminderJob({ userId: "user_1" }))

      expect(outcome?.status).toBe("skipped")
      expect(sent).toEqual([])
      expect(effects).toEqual([])
    })

    it("retries a refused-for-now send with the delivery row's outcome", async () => {
      results = [
        {
          status: "rejected",
          error: { code: "throttled", message: "Throttled.", httpStatusCode: 429 },
        },
      ]
      const { queue } = createTestQueue()

      expect(queue.handle(createReminderJob({ userId: "user_1" }))).rejects.toThrow("throttled")
    })
  })

  describe("edge cases", () => {
    it("runs onSent for a duplicate of a sent row, through the outcome's delivery", async () => {
      const { queue } = createTestQueue()
      const job = createReminderJob({ userId: "user_1" })

      await queue.handle(job)
      const outcome = await queue.handle(job)

      expect(outcome?.status).toBe("duplicate")
      expect(sent).toHaveLength(1)
      expect(effects).toEqual(["sent:ad-reminder", "sent:ad-reminder"])
    })

    it("types a notification outcome as an email send outcome, without a cast", () => {
      // Type-checks only when the outcome carries `delivery` in the email package's shape.
      function toEmailOutcome(outcome: NotificationOutcome): EmailSendOutcome {
        return outcome
      }

      expect(toEmailOutcome({ status: "duplicate", delivery: { status: "sent" } })).toBeDefined()
    })

    it("sends the rendered message as is without a content option", async () => {
      const delivery = createEmailDelivery({
        mailer: {
          async trySend(message: QueuedEmailMessage) {
            sent.push(message)
            return { status: "accepted", messageId: "ses-message-id" }
          },
        },
        store: createMemoryDeliveryStore([]),
      })
      const notifications = createNotifications({
        categories,
        channels: { email: createEmailChannel(delivery) },
        preferences: { list: async () => [], set: async () => {} },
        unsubscribe: {
          secret: "test-secret-with-at-least-32-characters",
          url: "https://app.example.com/api/unsubscribe",
        },
      })
      const { send } = createEmailQueueNotifications(notifications, {
        templates: { "ad-reminder": "reminders" },
      })
      const content: QueuedEmailContent = {
        subject: "Plain",
        react: createElement("p"),
        tags: { type: "ad-reminder" },
      }

      await send(createReminderJob({ userId: "user_1" }), content)

      expect(sent[0]?.subject).toBe("Plain")
    })
  })
})
