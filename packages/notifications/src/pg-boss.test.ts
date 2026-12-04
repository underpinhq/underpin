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
  let logged: [string, Record<string, unknown>][]

  function createTestQueue({ withContent = true, topics = false } = {}) {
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
      channels: { email: createEmailChannel(delivery, { topics }) },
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
      content: withContent
        ? (content, links, email) => ({
            ...content,
            subject: `${content.subject} [${links.preferencesUrl ?? "no page"}] ${email.userId}`,
          })
        : undefined,
      preferencesUrl: (email: QueuedEmail<JobContext>) =>
        email.context?.workspaceId && `https://app.example.com/${email.context.workspaceId}`,
    })
    const queue = createEmailQueue<JobContext>({
      templates: [Reminder, Receipt],
      delivery,
      send: queueNotifications.send,
      onSent: email => void effects.push(`sent:${email.type}`),
      logger: { error: (message, details) => void logged.push([message, details]) },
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
    logged = []
  })

  describe("happy paths", () => {
    it("sends a listed template through notify, with the one-click headers", async () => {
      const { queue, queueNotifications } = createTestQueue()

      const outcome = await queue.handle(createReminderJob({ userId: "user_1" }))

      expect(outcome?.status).toBe("sent")
      expect(sent[0]?.to).toEqual({ email: "owner@example.net", name: "Owner" })
      expect(sent[0]).toMatchObject({
        headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      })
      expect(deliveries[0]?.dedupeKey).toBe("email:ad-reminder:sub_1:owner@example.net")
      expect(effects).toEqual(["sent:ad-reminder"])
      expect(queueNotifications.types.get("ad-reminder")?.category).toBe("reminders")
    })

    it("sends a listed template with its category as the topic and no one-click headers when topics are on", async () => {
      const { queue } = createTestQueue({ topics: true })

      const outcome = await queue.handle(createReminderJob({ userId: "user_1" }))

      expect(outcome?.status).toBe("sent")
      expect(sent[0]).toMatchObject({ topic: "reminders", headers: {} })
    })

    it.each([
      ["ws_1", "Your ad on example.net [https://app.example.com/ws_1] user_1"],
      [undefined, "Your ad on example.net [no page] user_1"],
    ])(
      "links the job's preferences page %p through content, without the token",
      async (workspaceId, subject) => {
        const { queue } = createTestQueue()

        await queue.handle(createReminderJob({ userId: "user_1", workspaceId }))

        expect(sent[0]?.subject).toBe(subject)
      },
    )

    it("sends the rendered message as is without a content option", async () => {
      const { queue } = createTestQueue({ withContent: false })

      await queue.handle(createReminderJob({ userId: "user_1" }))

      expect(sent[0]?.subject).toBe("Your ad on example.net")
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

    it("fails a send to an address the transport refused, logs it and never retries it", async () => {
      results = [
        {
          status: "rejected",
          error: {
            code: "address-rejected",
            message: "Chute refused the recipient's address.",
            httpStatusCode: 422,
            providerCode: "ADDRESS_REJECTED",
            rejectReason: "no_mail_host",
            messageId: "msg_rejected",
          },
        },
      ]
      const { queue } = createTestQueue()

      const outcome = await queue.handle(createReminderJob({ userId: "user_1" }))

      expect(outcome).toMatchObject({
        status: "failed",
        error: { code: "address-rejected", rejectReason: "no_mail_host" },
      })
      expect(deliveries[0]).toMatchObject({ status: "failed", error: "address-rejected" })
      expect(logged).toEqual([
        ["Email refused, not retrying", expect.objectContaining({ code: "address-rejected" })],
      ])
      expect(sent).toHaveLength(1)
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

      await expect(queue.handle(createReminderJob({ userId: "user_1" }))).rejects.toThrow(
        "throttled",
      )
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
  })
})
