import { beforeEach, describe, expect, it } from "bun:test"
import {
  createEmailDelivery,
  type EmailDeliveryRecord,
  isDelivered,
  type EmailDeliveryStore,
  type MailerMessage,
  type MailerSendResult,
} from "~/index"

const message: MailerMessage = {
  to: { email: "lukasz@example.net", name: "Łukasz" },
  subject: "Your first site is live",
  text: "Your first site is live.",
}

const key = { type: "first-site", dedupeKey: "first-site-user_1" }

const accepted: MailerSendResult = { status: "accepted", messageId: "ses-message-id" }

const throttled: MailerSendResult = {
  status: "rejected",
  error: { code: "throttled", message: "Amazon SES throttled the send.", httpStatusCode: 429 },
}

const refused: MailerSendResult = {
  status: "rejected",
  error: { code: "ses-rejected", message: "Amazon SES refused the email.", httpStatusCode: 400 },
}

// Keeps rows in memory and applies each update only on a matching version, like the
// conditional `updateMany` in the README's Prisma store.
function createMemoryStore() {
  const rows = new Map<string, EmailDeliveryRecord>()
  let nextId = 1

  const store: EmailDeliveryStore = {
    async create(data) {
      if ([...rows.values()].some(row => row.dedupeKey === data.dedupeKey)) {
        return
      }

      const row: EmailDeliveryRecord = {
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

    async prune({ createdBefore, statuses }) {
      const old = [...rows.values()].filter(
        row => row.createdAt < createdBefore && statuses.includes(row.status),
      )
      old.forEach(row => rows.delete(row.id))

      return old.length
    },
  }

  return { store, rows }
}

describe("createEmailDelivery", () => {
  let rows: Map<string, EmailDeliveryRecord>
  let store: EmailDeliveryStore
  let sent: MailerMessage[]
  let results: MailerSendResult[]
  let date: Date

  const mailer = {
    async trySend(email: MailerMessage) {
      sent.push(email)
      return results.shift() ?? accepted
    },
  }

  function createTestDelivery() {
    return createEmailDelivery({ mailer, store, now: () => date })
  }

  function getRow() {
    return [...rows.values()][0]
  }

  beforeEach(() => {
    ;({ store, rows } = createMemoryStore())
    sent = []
    results = []
    date = new Date("2026-11-29T12:00:00Z")
  })

  describe("happy paths", () => {
    it("sends the email with the row's dedupe key and records the provider message ID", async () => {
      const result = await createTestDelivery().send(message, key)

      expect(result.status).toBe("sent")
      expect(sent).toEqual([{ ...message, dedupeKey: key.dedupeKey }])
      expect(getRow()).toEqual({
        id: "delivery_1",
        type: "first-site",
        dedupeKey: "first-site-user_1",
        recipient: "lukasz@example.net",
        status: "sent",
        reason: null,
        providerMessageId: "ses-message-id",
        attempts: 1,
        error: null,
        createdAt: date,
        updatedAt: date,
        sentAt: date,
      })
    })

    it("records a skip with its reason without sending", async () => {
      const result = await createTestDelivery().skip({
        ...key,
        to: message.to,
        reason: "preference-disabled",
      })

      expect(result.status).toBe("skipped")
      expect(sent).toEqual([])
      expect(getRow()).toMatchObject({ status: "skipped", reason: "preference-disabled" })
    })

    it("records a dry run as skipped", async () => {
      results = [{ status: "skipped" }]

      expect((await createTestDelivery().send(message, key)).status).toBe("skipped")
      expect(getRow()).toMatchObject({ status: "skipped", reason: "dry-run" })
    })

    it("records an email the transport took and skipped as skipped, with its reason", async () => {
      results = [{ status: "accepted", messageId: "chute-message-id", skipReason: "unsubscribed" }]

      const result = await createTestDelivery().send(message, key)

      expect(result.status).toBe("skipped")
      expect(isDelivered(result)).toBe(false)
      expect(getRow()).toMatchObject({
        status: "skipped",
        reason: "unsubscribed",
        providerMessageId: "chute-message-id",
        error: null,
        sentAt: null,
      })
    })

    it("answers a later send of a skipped key as a duplicate that was not delivered", async () => {
      results = [{ status: "accepted", messageId: "chute-message-id", skipReason: "suppressed" }]
      await createTestDelivery().send(message, key)

      const result = await createTestDelivery().send(message, key)

      expect(result.status).toBe("duplicate")
      expect(isDelivered(result)).toBe(false)
      expect(sent).toHaveLength(1)
    })

    it("stores every recipient's email without display names", async () => {
      await createTestDelivery().send(
        { ...message, to: ["owner@example.net", { email: "team@example.net", name: "Team" }] },
        key,
      )

      expect(getRow()?.recipient).toBe("owner@example.net, team@example.net")
    })
  })

  describe("sad paths", () => {
    it("puts the row back to pending on a retryable failure and sends it on the retry", async () => {
      results = [throttled, accepted]
      const delivery = createTestDelivery()

      const first = await delivery.send(message, key)

      expect(first).toMatchObject({ status: "retry", error: { code: "throttled" } })
      expect(getRow()).toMatchObject({ status: "pending", attempts: 1, error: "throttled" })

      const second = await delivery.send(message, key)

      expect(second.status).toBe("sent")
      expect(sent).toHaveLength(2)
      expect(rows.size).toBe(1)
      expect(getRow()).toMatchObject({ status: "sent", attempts: 2, error: null })
    })

    it("marks the row failed on a permanent failure, and a later send tries again", async () => {
      results = [refused, accepted]
      const delivery = createTestDelivery()

      const first = await delivery.send(message, key)

      expect(first).toMatchObject({ status: "failed", error: { code: "ses-rejected" } })
      expect(getRow()).toMatchObject({ status: "failed", error: "ses-rejected" })

      const second = await delivery.send(message, key)

      expect(second.status).toBe("sent")
      expect(getRow()).toMatchObject({ status: "sent", attempts: 2, error: null })
    })

    it("resolves failed without a row for a recipient that is not an address", async () => {
      const result = await createTestDelivery().send(
        { ...message, to: [null] as unknown as string[] },
        key,
      )

      expect(result).toEqual({
        status: "failed",
        error: { code: "invalid-message", message: "An address in the email has no valid email." },
      })
      expect(rows.size).toBe(0)
      expect(sent).toHaveLength(0)
    })

    it("releases the row and rethrows when the mailer throws", async () => {
      const failing = createEmailDelivery({
        mailer: {
          async trySend() {
            throw new TypeError("Template wrapper failed")
          },
        },
        store,
        now: () => date,
      })

      await expect(failing.send(message, key)).rejects.toThrow("Template wrapper failed")
      expect(getRow()).toMatchObject({ status: "pending", attempts: 1 })
    })
  })

  describe("edge cases", () => {
    it("resolves a repeated key as a duplicate without sending twice", async () => {
      const delivery = createTestDelivery()

      await delivery.send(message, key)
      const result = await delivery.send(message, key)

      expect(result).toMatchObject({ status: "duplicate", delivery: { status: "sent" } })
      expect(sent).toHaveLength(1)
    })

    it("sends once when two calls race for the same key", async () => {
      const { promise: gate, resolve: release } = Promise.withResolvers<void>()
      const slow = createEmailDelivery({
        mailer: {
          async trySend(email: MailerMessage) {
            sent.push(email)
            await gate
            return accepted
          },
        },
        store,
        now: () => date,
      })

      const first = slow.send(message, key)
      const second = slow.send(message, key)
      const secondResult = await second
      release()

      expect(secondResult.status).toBe("retry")
      expect((await first).status).toBe("sent")
      expect(sent).toHaveLength(1)
    })

    it("takes over a row left in sending past the stale window", async () => {
      await store.create({
        ...key,
        recipient: "lukasz@example.net",
        status: "pending",
        reason: null,
        createdAt: date,
        updatedAt: date,
      })
      await store.update(
        "delivery_1",
        { status: "pending", attempts: 0 },
        {
          status: "sending",
          attempts: 1,
        },
      )
      date = new Date("2026-11-29T12:11:00Z")

      const result = await createTestDelivery().send(message, key)

      expect(result.status).toBe("sent")
      expect(getRow()).toMatchObject({ status: "sent", attempts: 2 })
    })

    it("resolves a key that was sent as a duplicate when skipped later", async () => {
      const delivery = createTestDelivery()

      await delivery.send(message, key)
      const result = await delivery.skip({ ...key, to: message.to, reason: "preference-disabled" })

      expect(result).toMatchObject({ status: "duplicate", delivery: { status: "sent" } })
    })

    it("turns a pending row into the skip", async () => {
      results = [throttled]
      const delivery = createTestDelivery()

      await delivery.send(message, key)
      const result = await delivery.skip({ ...key, to: message.to, reason: "preference-disabled" })

      expect(result).toMatchObject({ status: "skipped", delivery: { status: "skipped" } })
      expect(getRow()).toMatchObject({ status: "skipped", reason: "preference-disabled" })
    })

    it.each([0, 0.5, -1, Number.NaN])("refuses to prune a window of %p days", async days => {
      await expect(createTestDelivery().prune({ olderThanDays: days })).rejects.toThrow(RangeError)
    })

    it("prunes finished rows older than 30 days by default and keeps pending ones", async () => {
      results = [accepted, throttled]
      const delivery = createTestDelivery()
      date = new Date("2026-10-01T12:00:00Z")
      await delivery.send(message, { type: "first-site", dedupeKey: "first-site-user_old" })
      await delivery.send(message, { type: "first-site", dedupeKey: "first-site-user_pending" })
      date = new Date("2026-11-20T12:00:00Z")
      await delivery.send(message, key)
      date = new Date("2026-11-29T12:00:00Z")

      expect(await delivery.prune()).toBe(1)
      expect([...rows.values()].map(row => row.dedupeKey)).toEqual([
        "first-site-user_pending",
        "first-site-user_1",
      ])
    })
  })
})
