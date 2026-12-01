import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import {
  createSesFeedbackConsumer,
  createSesFeedbackHandler,
  type EmailDeliveryFeedbackStore,
  type EmailDeliveryRecord,
  parseSesFeedbackEvent,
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

// An in-memory delivery table with the two lookups the consumer needs.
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

    async countBounces({ recipient, bounceType, since }) {
      return rows.filter(
        row =>
          row.recipient === recipient &&
          row.bounceType === bounceType &&
          row.bouncedAt !== undefined &&
          row.bouncedAt !== null &&
          row.bouncedAt >= since,
      ).length
    },
  }
}

describe("parseSesFeedbackEvent", () => {
  it("reads a bounce from an event-publishing record", () => {
    const event = parseSesFeedbackEvent(JSON.stringify(createBounce("Permanent")))

    expect(event).toEqual({
      type: "bounce",
      messageId: "ses-message-1",
      recipients: ["reader@example.net"],
      timestamp: new Date("2026-12-01T10:00:00.000Z"),
      feedbackId: "feedback-1",
      tags: { "ses:configuration-set": ["example-transactional"], type: ["first-site"] },
      bounceType: "Permanent",
      bounceSubType: "General",
    })
  })

  it("reads a complaint with its feedback type", () => {
    const event = parseSesFeedbackEvent(createComplaint())

    expect(event).toEqual({
      type: "complaint",
      messageId: "ses-message-1",
      recipients: ["reader@example.net"],
      timestamp: new Date("2026-12-01T11:00:00.000Z"),
      feedbackId: "feedback-2",
      tags: {},
      feedbackType: "abuse",
    })
  })

  it("reads a complaint without a feedback report", () => {
    const event = parseSesFeedbackEvent(createComplaint({ hasFeedbackReport: false }))

    expect(event?.type).toBe("complaint")
    expect(event && "feedbackType" in event).toBe(false)
  })

  it("reads a notification that names the type notificationType", () => {
    const { eventType, ...notification } = createComplaint()

    expect(parseSesFeedbackEvent({ ...notification, notificationType: eventType })?.type).toBe(
      "complaint",
    )
  })

  it("unwraps an SNS envelope", () => {
    const envelope = { Type: "Notification", Message: JSON.stringify(createBounce("Transient")) }

    expect(parseSesFeedbackEvent(envelope)?.type).toBe("bounce")
  })

  it("keeps only the address of a recipient with a display name", () => {
    const record = createBounce("Permanent", { recipients: ["Reader <reader@example.net>"] })

    expect(parseSesFeedbackEvent(record)?.recipients).toEqual(["reader@example.net"])
  })

  it("returns undefined for another event type", () => {
    const delivery = { eventType: "Delivery", mail: { messageId: "ses-message-1" }, delivery: {} }

    expect(parseSesFeedbackEvent(delivery)).toBeUndefined()
  })

  it("returns undefined for a body that is not JSON", () => {
    expect(parseSesFeedbackEvent("not json")).toBeUndefined()
  })

  it("returns undefined for a bounce without recipients", () => {
    const record = createBounce("Permanent", { recipients: [] })

    expect(parseSesFeedbackEvent(record)).toBeUndefined()
  })

  it("returns undefined for an unknown bounce type", () => {
    expect(parseSesFeedbackEvent(createBounce("Unknown"))).toBeUndefined()
  })
})

describe("createSesFeedbackHandler", () => {
  let rows: EmailDeliveryRecord[]
  let calls: UndeliverableEmail[]

  function createHandler(options: { withStore?: boolean; fail?: boolean } = {}) {
    const { withStore = true, fail = false } = options

    return createSesFeedbackHandler({
      ...(withStore && { store: createMemoryStore(rows) }),
      onUndeliverable: email => {
        if (fail) {
          throw new Error("Database unavailable")
        }

        calls.push(email)
      },
      now: () => now,
    })
  }

  function parse(record: unknown) {
    const event = parseSesFeedbackEvent(record)

    if (!event) {
      throw new Error("The test record does not parse.")
    }

    return event
  }

  beforeEach(() => {
    rows = [createRow(1)]
    calls = []
  })

  describe("happy paths", () => {
    it("reports a permanent bounce as a hard bounce and records it on the row", async () => {
      await createHandler().handle(parse(createBounce("Permanent", { bounceSubType: "NoEmail" })))

      expect(
        calls.map(({ email, kind, reason, messageId }) => ({ email, kind, reason, messageId })),
      ).toEqual([
        {
          email: "reader@example.net",
          kind: "hard-bounce",
          reason: "NoEmail",
          messageId: "ses-message-1",
        },
      ])
      expect(calls[0]?.delivery?.id).toBe("delivery_1")
      expect(rows[0]?.bounceType).toBe("Permanent")
      expect(rows[0]?.bouncedAt).toEqual(new Date("2026-12-01T10:00:00.000Z"))
    })

    it("reports a complaint and records it on the row", async () => {
      await createHandler().handle(parse(createComplaint()))

      expect(calls.map(({ kind, reason }) => ({ kind, reason }))).toEqual([
        { kind: "complaint", reason: "abuse" },
      ])
      expect(rows[0]?.complainedAt).toEqual(new Date("2026-12-01T11:00:00.000Z"))
    })

    it("reports a soft bounce once the address reaches 3 transient bounces in 14 days", async () => {
      rows.push(
        createRow(2, { bounceType: "Transient", bouncedAt: new Date("2026-11-25T00:00:00Z") }),
        createRow(3, { bounceType: "Transient", bouncedAt: new Date("2026-11-28T00:00:00Z") }),
      )

      await createHandler().handle(
        parse(createBounce("Transient", { bounceSubType: "MailboxFull" })),
      )

      expect(calls.map(({ kind, reason }) => ({ kind, reason }))).toEqual([
        { kind: "soft-bounce", reason: "MailboxFull" },
      ])
    })

    it("reports a hard bounce without a store", async () => {
      await createHandler({ withStore: false }).handle(parse(createBounce("Permanent")))

      expect(calls.map(call => call.kind)).toEqual(["hard-bounce"])
      expect(calls[0]?.delivery).toBeUndefined()
    })
  })

  describe("sad paths", () => {
    it("rethrows a failed hook and leaves the row unrecorded", async () => {
      const handle = createHandler({ fail: true }).handle(parse(createBounce("Permanent")))

      await expect(handle).rejects.toThrow("Database unavailable")
      expect(rows[0]?.bouncedAt).toBeNull()
    })
  })

  describe("edge cases", () => {
    it("records a transient bounce below the threshold without a call", async () => {
      rows.push(
        createRow(2, { bounceType: "Transient", bouncedAt: new Date("2026-11-28T00:00:00Z") }),
        // Outside the 14-day window.
        createRow(3, { bounceType: "Transient", bouncedAt: new Date("2026-11-10T00:00:00Z") }),
      )

      await createHandler().handle(parse(createBounce("Transient")))

      expect(calls).toEqual([])
      expect(rows[0]?.bounceType).toBe("Transient")
    })

    it("reports every transient bounce past the threshold", async () => {
      rows.push(
        createRow(2, { bounceType: "Transient", bouncedAt: new Date("2026-11-22T00:00:00Z") }),
        createRow(3, { bounceType: "Transient", bouncedAt: new Date("2026-11-25T00:00:00Z") }),
        createRow(4, { bounceType: "Transient", bouncedAt: new Date("2026-11-28T00:00:00Z") }),
      )

      await createHandler().handle(parse(createBounce("Transient")))

      expect(calls.map(call => call.kind)).toEqual(["soft-bounce"])
      expect(rows[0]?.bounceType).toBe("Transient")
    })

    it("calls the soft-bounce hook again after it failed at the threshold", async () => {
      rows.push(
        createRow(2, { bounceType: "Transient", bouncedAt: new Date("2026-11-25T00:00:00Z") }),
        createRow(3, { bounceType: "Transient", bouncedAt: new Date("2026-11-28T00:00:00Z") }),
      )
      const event = parse(createBounce("Transient"))
      await createHandler({ fail: true })
        .handle(event)
        .catch(() => {})

      await createHandler().handle(event)

      expect(calls.map(call => call.kind)).toEqual(["soft-bounce"])
    })

    it("reports a complaint without a feedback type with the reason complaint", async () => {
      await createHandler().handle(parse(createComplaint({ hasFeedbackReport: false })))

      expect(calls.map(({ kind, reason }) => ({ kind, reason }))).toEqual([
        { kind: "complaint", reason: "complaint" },
      ])
    })

    it("ignores a transient bounce without a store", async () => {
      await createHandler({ withStore: false }).handle(parse(createBounce("Transient")))

      expect(calls).toEqual([])
    })

    it("records an undetermined bounce without a call", async () => {
      await createHandler().handle(parse(createBounce("Undetermined")))

      expect(calls).toEqual([])
      expect(rows[0]?.bounceType).toBe("Undetermined")
    })

    it("calls the hook once for an event handled twice", async () => {
      const handler = createHandler()
      const event = parse(createBounce("Permanent"))

      await handler.handle(event)
      await handler.handle(event)

      expect(calls).toHaveLength(1)
    })

    it("calls the hook again after a failed call", async () => {
      const event = parse(createBounce("Permanent"))
      await createHandler({ fail: true })
        .handle(event)
        .catch(() => {})

      await createHandler().handle(event)

      expect(calls.map(call => call.kind)).toEqual(["hard-bounce"])
    })

    it("calls the hook for each bounced recipient", async () => {
      const record = createBounce("Permanent", {
        recipients: ["reader@example.net", "team@example.net"],
      })

      await createHandler().handle(parse(record))

      expect(calls.map(call => call.email)).toEqual(["reader@example.net", "team@example.net"])
    })

    it("throws a RangeError for a soft-bounce count below 1", () => {
      expect(() =>
        createSesFeedbackHandler({ onUndeliverable: () => {}, softBounce: { count: 0 } }),
      ).toThrow(RangeError)
    })
  })
})

interface SqsRequest {
  action: string
  body: Record<string, unknown>
}

describe("createSesFeedbackConsumer", () => {
  let server: Bun.Server<undefined>
  let requests: SqsRequest[]
  let batches: ReturnType<typeof createMessage>[][]
  let failedDeletes: { Id: string; Code: string; SenderFault: boolean }[]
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

  function createConsumer(onUndeliverable: (email: UndeliverableEmail) => void = () => {}) {
    return createSesFeedbackConsumer({
      queueUrl: `http://127.0.0.1:${server.port}/123456789012/ses-feedback-example`,
      region: "eu-central-1",
      credentials,
      logger,
      onUndeliverable: email => {
        onUndeliverable(email)
        calls.push(email)
      },
    })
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
    it("handles a batch and deletes the handled messages", async () => {
      batches = [[createMessage(1, createBounce("Permanent")), createMessage(2, createComplaint())]]

      const result = await createConsumer().poll()

      expect(result).toEqual({ received: 2, handled: 2, ignored: 0, failed: 0 })
      expect(calls.map(call => call.kind)).toEqual(["hard-bounce", "complaint"])
      expect(getDeletedHandles()).toEqual(["receipt-1", "receipt-2"])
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
    it("leaves a message whose hook failed on the queue for redelivery", async () => {
      batches = [
        [
          createMessage(1, createBounce("Permanent", { messageId: "ses-message-1" })),
          createMessage(2, createBounce("Permanent", { messageId: "ses-message-2" })),
        ],
      ]

      const result = await createConsumer(email => {
        if (email.messageId === "ses-message-1") {
          throw new Error("Database unavailable")
        }
      }).poll()

      expect(result).toEqual({ received: 2, handled: 1, ignored: 0, failed: 1 })
      expect(getDeletedHandles()).toEqual(["receipt-2"])
      expect(logs.map(({ level, message }) => ({ level, message }))).toEqual([
        { level: "error", message: "SES feedback handling failed, retrying" },
      ])
    })

    it("logs only the name and code of a hook error, never its message", async () => {
      batches = [[createMessage(1, createBounce("Permanent"))]]
      const failure = Object.assign(new Error("No user with email reader@example.net"), {
        code: "P2025",
      })

      await createConsumer(() => {
        throw failure
      }).poll()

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

    it("logs and deletes a poison message", async () => {
      batches = [[createMessage(1, "{ not json"), createMessage(2, createBounce("Permanent"))]]

      const result = await createConsumer().poll()

      expect(result).toEqual({ received: 2, handled: 1, ignored: 1, failed: 0 })
      expect(getDeletedHandles()).toEqual(["receipt-1", "receipt-2"])
      expect(logs).toEqual([
        {
          level: "warn",
          message: "SES feedback message ignored",
          details: { sqsMessageId: "sqs-1" },
        },
      ])
    })

    it("logs messages SQS failed to delete without the address", async () => {
      batches = [[createMessage(1, createBounce("Permanent"))]]
      failedDeletes = [{ Id: "0", Code: "ReceiptHandleIsInvalid", SenderFault: true }]

      await createConsumer().poll()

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
