import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import {
  createSesFeedbackConsumer,
  type EmailDeliveryFeedbackStore,
  type EmailDeliveryRecord,
  type SesFeedbackLogger,
  type UndeliverableEmail,
} from "~/index"

const credentials = { accessKeyId: "test-access-key", secretAccessKey: "test-secret-key" }

const now = new Date("2026-12-01T12:00:00Z")

function createBounce(
  bounceType: string,
  {
    messageId = "ses-message-1",
    timestamp = "2026-12-01T10:00:00.000Z",
    bounceSubType = "General",
    recipients = ["reader@example.net"],
  } = {},
) {
  return {
    eventType: "Bounce",
    bounce: {
      bounceType,
      bounceSubType,
      bouncedRecipients: recipients.map(emailAddress => ({
        emailAddress,
        action: "failed",
        status: "5.1.1",
        diagnosticCode: "smtp; 550 5.1.1 user unknown",
      })),
      timestamp,
      feedbackId: "feedback-1",
      reportingMTA: "dsn; mta.example.net",
    },
    mail: {
      timestamp: "2026-12-01T09:59:00.000Z",
      source: "Example <mail@example.com>",
      messageId,
      destination: recipients,
      tags: { "ses:configuration-set": ["example-transactional"], type: ["first-site"] },
    },
  }
}

function createComplaint({ messageId = "ses-message-1", hasFeedbackReport = true } = {}) {
  return {
    eventType: "Complaint",
    complaint: {
      complainedRecipients: [{ emailAddress: "reader@example.net" }],
      timestamp: "2026-12-01T11:00:00.000Z",
      feedbackId: "feedback-2",
      ...(hasFeedbackReport && {
        complaintFeedbackType: "abuse",
        userAgent: "Mail Feedback Loop",
      }),
    },
    mail: {
      timestamp: "2026-12-01T09:59:00.000Z",
      source: "mail@example.com",
      messageId,
      destination: ["reader@example.net"],
    },
  }
}

function createRow(index: number, data: Partial<EmailDeliveryRecord> = {}): EmailDeliveryRecord {
  return {
    id: `delivery_${index}`,
    type: "first-site",
    dedupeKey: `first-site-${index}`,
    recipient: "reader@example.net",
    status: "sent",
    reason: null,
    providerMessageId: `ses-message-${index}`,
    attempts: 1,
    error: null,
    createdAt: now,
    updatedAt: now,
    sentAt: now,
    bounceType: null,
    bouncedAt: null,
    complainedAt: null,
    ...data,
  }
}

// An in-memory delivery table with the lookup the consumer needs.
function createMemoryStore(rows: EmailDeliveryRecord[]): EmailDeliveryFeedbackStore {
  return {
    create: async () => undefined,
    find: async () => undefined,
    prune: async () => 0,

    async update(id, expected, data) {
      const row = rows.find(row => row.id === id)

      if (!row || row.status !== expected.status || row.attempts !== expected.attempts) {
        return false
      }

      Object.assign(row, data)

      return true
    },

    async findByProviderMessageId(providerMessageId) {
      const row = rows.find(row => row.providerMessageId === providerMessageId)

      return row && { ...row }
    },
  }
}

interface SqsRequest {
  action: string
  body: Record<string, unknown>
}

describe("createSesFeedbackConsumer", () => {
  let server: Bun.Server<undefined>
  let requests: SqsRequest[]
  let batches: ReturnType<typeof createMessage>[][]
  let failedDeletes: { Id: string; Code: string; SenderFault: boolean }[]
  let rows: EmailDeliveryRecord[]
  let calls: UndeliverableEmail[]
  let logs: { level: string; message: string; details: Record<string, unknown> }[]

  const logger: SesFeedbackLogger = {
    warn: (message, details) => logs.push({ level: "warn", message, details }),
    error: (message, details) => logs.push({ level: "error", message, details }),
  }

  function createMessage(index: number, body: unknown) {
    const text = typeof body === "string" ? body : JSON.stringify(body)

    return {
      MessageId: `sqs-${index}`,
      ReceiptHandle: `receipt-${index}`,
      Body: text,
      // The SDK checks each body against its MD5, as SQS sends it.
      MD5OfBody: new Bun.CryptoHasher("md5").update(text).digest("hex"),
    }
  }

  function createConsumer({
    withStore = true,
    onUndeliverable = () => {},
  }: { withStore?: boolean; onUndeliverable?: (email: UndeliverableEmail) => void } = {}) {
    return createSesFeedbackConsumer({
      queueUrl: `http://127.0.0.1:${server.port}/123456789012/ses-feedback-example`,
      region: "eu-central-1",
      credentials,
      logger,
      ...(withStore && { store: createMemoryStore(rows) }),
      onUndeliverable: email => {
        onUndeliverable(email)
        calls.push(email)
      },
    })
  }

  // Queues the records as one batch, polls once and resolves the result.
  async function pollRecords(records: unknown[], consumer = createConsumer()) {
    batches = [records.map((record, index) => createMessage(index + 1, record))]

    return await consumer.poll()
  }

  function getDeletedHandles(): unknown[] {
    return requests
      .filter(request => request.action === "DeleteMessageBatch")
      .flatMap(request => (request.body.Entries as { ReceiptHandle: string }[]) ?? [])
      .map(entry => entry.ReceiptHandle)
  }

  beforeEach(() => {
    requests = []
    batches = []
    failedDeletes = []
    rows = [createRow(1), createRow(2)]
    calls = []
    logs = []
    server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(request) {
        const action = request.headers.get("x-amz-target")?.replace("AmazonSQS.", "") ?? ""
        const body = (await request.json()) as Record<string, unknown>
        requests.push({ action, body })
        const headers = { "Content-Type": "application/x-amz-json-1.0" }

        if (action === "ReceiveMessage") {
          return Response.json({ Messages: batches.shift() ?? [] }, { headers })
        }

        return Response.json({ Successful: [], Failed: failedDeletes }, { headers })
      },
    })
    // The queue URL's host is the endpoint, so the SDK warns of nothing.
    process.env.AWS_ENDPOINT_URL_SQS = `http://127.0.0.1:${server.port}`
  })

  afterEach(() => {
    delete process.env.AWS_ENDPOINT_URL_SQS
    server.stop(true)
  })

  describe("happy paths", () => {
    it("reports a permanent bounce, records it on the row and deletes the message", async () => {
      const result = await pollRecords([createBounce("Permanent", { bounceSubType: "NoEmail" })])

      expect(result).toEqual({ received: 1, handled: 1, ignored: 0, failed: 0 })
      expect(calls).toEqual([
        {
          email: "reader@example.net",
          kind: "hard-bounce",
          reason: "NoEmail",
          messageId: "ses-message-1",
          delivery: createRow(1),
          event: {
            type: "bounce",
            messageId: "ses-message-1",
            recipients: ["reader@example.net"],
            timestamp: new Date("2026-12-01T10:00:00.000Z"),
            feedbackId: "feedback-1",
            tags: { "ses:configuration-set": ["example-transactional"], type: ["first-site"] },
            bounceType: "Permanent",
            bounceSubType: "NoEmail",
          },
        },
      ])
      expect(rows[0]?.bounceType).toBe("Permanent")
      expect(rows[0]?.bouncedAt).toEqual(new Date("2026-12-01T10:00:00.000Z"))
      expect(getDeletedHandles()).toEqual(["receipt-1"])
    })

    it("reports a complaint with its feedback type and records it on the row", async () => {
      await pollRecords([createComplaint()])

      expect(calls.map(({ kind, reason }) => ({ kind, reason }))).toEqual([
        { kind: "complaint", reason: "abuse" },
      ])
      expect(rows[0]?.complainedAt).toEqual(new Date("2026-12-01T11:00:00.000Z"))
    })

    it("records a transient or undetermined bounce on the row without a call", async () => {
      const result = await pollRecords([
        createBounce("Transient", { bounceSubType: "MailboxFull" }),
        createBounce("Undetermined", { messageId: "ses-message-2" }),
      ])

      expect(result).toEqual({ received: 2, handled: 2, ignored: 0, failed: 0 })
      expect(calls).toEqual([])
      expect(rows.map(row => row.bounceType)).toEqual(["Transient", "Undetermined"])
    })

    it("reports a hard bounce without a store", async () => {
      await pollRecords([createBounce("Permanent")], createConsumer({ withStore: false }))

      expect(calls.map(call => call.kind)).toEqual(["hard-bounce"])
      expect(calls[0]?.delivery).toBeUndefined()
    })

    it("asks SQS for a full batch with the visibility timeout and wait time", async () => {
      await createConsumer().poll()

      expect(requests[0]?.body).toEqual({
        QueueUrl: `http://127.0.0.1:${server.port}/123456789012/ses-feedback-example`,
        MaxNumberOfMessages: 10,
        VisibilityTimeout: 300,
        WaitTimeSeconds: 10,
      })
    })
  })

  describe("sad paths", () => {
    it("leaves a message whose hook failed on the queue and logs no address", async () => {
      const failure = Object.assign(new Error("No user with email reader@example.net"), {
        code: "P2025",
      })
      const consumer = createConsumer({
        onUndeliverable: email => {
          if (email.messageId === "ses-message-1") {
            throw failure
          }
        },
      })

      const result = await pollRecords(
        [createBounce("Permanent"), createBounce("Permanent", { messageId: "ses-message-2" })],
        consumer,
      )

      expect(result).toEqual({ received: 2, handled: 1, ignored: 0, failed: 1 })
      expect(getDeletedHandles()).toEqual(["receipt-2"])
      expect(rows[0]?.bouncedAt).toBeNull()
      expect(logs).toEqual([
        {
          level: "error",
          message: "SES feedback handling failed, retrying",
          details: {
            sqsMessageId: "sqs-1",
            type: "bounce",
            error: { name: "Error", code: "P2025" },
          },
        },
      ])
    })

    it("logs and deletes every message that is not a bounce or a complaint", async () => {
      const result = await pollRecords([
        "{ not json",
        { eventType: "Delivery", mail: { messageId: "ses-message-1" }, delivery: {} },
        createBounce("Permanent", { recipients: [] }),
        createBounce("Unknown"),
      ])

      expect(result).toEqual({ received: 4, handled: 0, ignored: 4, failed: 0 })
      expect(getDeletedHandles()).toEqual(["receipt-1", "receipt-2", "receipt-3", "receipt-4"])
      expect(logs[0]).toEqual({
        level: "warn",
        message: "SES feedback message ignored",
        details: { sqsMessageId: "sqs-1" },
      })
    })

    it("logs messages SQS failed to delete without the address", async () => {
      failedDeletes = [{ Id: "0", Code: "ReceiptHandleIsInvalid", SenderFault: true }]

      await pollRecords([createBounce("Permanent")])

      expect(logs).toEqual([
        {
          level: "warn",
          message: "SES feedback messages not deleted",
          details: { count: 1, codes: ["ReceiptHandleIsInvalid"] },
        },
      ])
    })
  })

  describe("edge cases", () => {
    it("calls the hook once for a redelivered event", async () => {
      const consumer = createConsumer()

      await pollRecords([createBounce("Permanent")], consumer)
      await pollRecords([createBounce("Permanent")], consumer)

      expect(calls).toHaveLength(1)
    })

    it("calls the hook again when the event comes back after a failed call", async () => {
      let attempts = 0
      const consumer = createConsumer({
        onUndeliverable: () => {
          attempts++

          if (attempts === 1) {
            throw new Error("Database unavailable")
          }
        },
      })

      await pollRecords([createBounce("Permanent")], consumer)
      await pollRecords([createBounce("Permanent")], consumer)

      expect(attempts).toBe(2)
      expect(rows[0]?.bounceType).toBe("Permanent")
    })

    it("reads an SNS envelope, a notification and a recipient with a display name", async () => {
      const { eventType, ...notification } = createComplaint({ messageId: "ses-message-2" })

      await pollRecords(
        [
          { Type: "Notification", Message: JSON.stringify(createBounce("Permanent")) },
          { ...notification, notificationType: eventType },
          createBounce("Permanent", {
            messageId: "ses-message-3",
            recipients: ["Reader <team@example.net>"],
          }),
        ],
        createConsumer({ withStore: false }),
      )

      expect(calls.map(({ email, kind }) => ({ email, kind }))).toEqual([
        { email: "reader@example.net", kind: "hard-bounce" },
        { email: "reader@example.net", kind: "complaint" },
        { email: "team@example.net", kind: "hard-bounce" },
      ])
    })

    it("gives a complaint without a feedback report the reason complaint", async () => {
      await pollRecords([createComplaint({ hasFeedbackReport: false })])

      expect(calls.map(({ kind, reason }) => ({ kind, reason }))).toEqual([
        { kind: "complaint", reason: "complaint" },
      ])
    })

    it("calls the hook for each bounced recipient", async () => {
      await pollRecords([
        createBounce("Permanent", { recipients: ["reader@example.net", "team@example.net"] }),
      ])

      expect(calls.map(call => call.email)).toEqual(["reader@example.net", "team@example.net"])
    })

    it("receives again after a full batch, without waiting", async () => {
      const full = Array.from({ length: 10 }, (_, index) =>
        createMessage(index, createBounce("Undetermined", { messageId: `ses-message-${index}` })),
      )
      batches = [full, [createMessage(10, createComplaint())]]

      const result = await createConsumer().poll()

      const receives = requests.filter(request => request.action === "ReceiveMessage")
      expect(receives.map(request => request.body.WaitTimeSeconds)).toEqual([10, 0])
      expect(result.received).toBe(11)
    })

    it("sends no delete for an empty queue", async () => {
      const result = await createConsumer().poll()

      expect(result).toEqual({ received: 0, handled: 0, ignored: 0, failed: 0 })
      expect(requests.map(request => request.action)).toEqual(["ReceiveMessage"])
    })
  })
})
