import { beforeEach, describe, expect, it } from "bun:test"
import { createEmailDelivery, type MailerMessage, type MailerSendResult } from "~/index"
import {
  createPrismaEmailDeliveryStore,
  type PrismaEmailDeliveryDelegate,
  type PrismaEmailDeliveryRow,
} from "~/prisma"

// The error Prisma throws for a unique constraint violation, matched by its `code`.
class PrismaClientKnownRequestError extends Error {
  readonly code: string

  constructor(code: string) {
    super(`Prisma error ${code}`)
    this.code = code
  }
}

// An in-memory `db.emailDelivery`: a unique index on `dedupeKey`, `@default` values, and
// `updateMany` and `deleteMany` that match every field in `where`, as Postgres would.
function createFakeDelegate() {
  const rows: PrismaEmailDeliveryRow[] = []
  let nextId = 1

  const delegate: PrismaEmailDeliveryDelegate = {
    async create({ data }) {
      if (rows.some(row => row.dedupeKey === data.dedupeKey)) {
        throw new PrismaClientKnownRequestError("P2002")
      }

      const row: PrismaEmailDeliveryRow = {
        ...data,
        id: `delivery_${nextId++}`,
        providerMessageId: null,
        attempts: 0,
        error: null,
        sentAt: null,
      }
      rows.push(row)

      return { ...row }
    },

    async findUnique({ where }) {
      const row = rows.find(row => row.dedupeKey === where.dedupeKey)

      return row ? { ...row } : null
    },

    async findFirst({ where }) {
      const row = rows.find(row => row.providerMessageId === where.providerMessageId)

      return row ? { ...row } : null
    },

    async count({ where }) {
      return rows.filter(
        row =>
          row.recipient === where.recipient &&
          row.bounceType === where.bounceType &&
          row.bouncedAt !== undefined &&
          row.bouncedAt !== null &&
          row.bouncedAt >= where.bouncedAt.gte,
      ).length
    },

    async updateMany({ where, data }) {
      const matches = rows.filter(
        row =>
          row.id === where.id && row.status === where.status && row.attempts === where.attempts,
      )
      matches.forEach(row => Object.assign(row, data))

      return { count: matches.length }
    },

    async deleteMany({ where }) {
      const matches = rows.filter(
        row =>
          row.createdAt < where.createdAt.lt &&
          where.status.in.some(status => status === row.status),
      )
      matches.forEach(row => rows.splice(rows.indexOf(row), 1))

      return { count: matches.length }
    },
  }

  return { delegate, rows }
}

const created = new Date("2026-11-29T12:00:00Z")

const pending = {
  type: "first-site",
  dedupeKey: "first-site-user_1",
  recipient: "lukasz@example.net",
  status: "pending" as const,
  reason: null,
  createdAt: created,
  updatedAt: created,
}

describe("createPrismaEmailDeliveryStore", () => {
  let fake: ReturnType<typeof createFakeDelegate>

  beforeEach(() => {
    fake = createFakeDelegate()
  })

  describe("happy paths", () => {
    it("creates a row and finds it by its dedupe key", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)

      const row = await store.create(pending)

      expect(row?.status).toBe("pending")
      expect(await store.find("first-site-user_1")).toEqual(row)
    })

    it("updates a row that still has the expected status and attempts", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      const row = await store.create(pending)

      const isUpdated = await store.update(
        row?.id ?? "",
        { status: "pending", attempts: 0 },
        { status: "sending", attempts: 1 },
      )

      expect(isUpdated).toBe(true)
      expect(fake.rows[0]?.status).toBe("sending")
    })

    it("prunes only old rows with the given statuses", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      await store.create({ ...pending, dedupeKey: "a", status: "skipped" })
      await store.create({ ...pending, dedupeKey: "b" })

      const count = await store.prune({
        createdBefore: new Date("2026-11-30T00:00:00Z"),
        statuses: ["skipped"],
      })

      expect(count).toBe(1)
      expect(fake.rows.map(row => row.dedupeKey)).toEqual(["b"])
    })

    it("finds a row by its SES message ID", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      const row = await store.create(pending)
      await store.update(
        row?.id ?? "",
        { status: "pending", attempts: 0 },
        {
          providerMessageId: "ses-message-id",
        },
      )

      const found = await store.findByProviderMessageId("ses-message-id")

      expect(found?.id).toBe(row?.id ?? "")
      expect(await store.findByProviderMessageId("other-id")).toBeUndefined()
    })

    it("counts the recipient's bounces of one type since a date", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      const bounces = [
        { dedupeKey: "a", bounceType: "Transient", bouncedAt: "2026-11-20T00:00:00Z" },
        { dedupeKey: "b", bounceType: "Transient", bouncedAt: "2026-11-01T00:00:00Z" },
        { dedupeKey: "c", bounceType: "Permanent", bouncedAt: "2026-11-20T00:00:00Z" },
      ]

      for (const { dedupeKey, bounceType, bouncedAt } of bounces) {
        const row = await store.create({ ...pending, dedupeKey })
        await store.update(
          row?.id ?? "",
          { status: "pending", attempts: 0 },
          {
            bounceType,
            bouncedAt: new Date(bouncedAt),
          },
        )
      }

      const count = await store.countBounces({
        recipient: "lukasz@example.net",
        bounceType: "Transient",
        since: new Date("2026-11-15T00:00:00Z"),
      })

      expect(count).toBe(1)
    })

    it("sends once per key through createEmailDelivery", async () => {
      const sent: MailerMessage[] = []
      const accepted: MailerSendResult = { status: "accepted", messageId: "ses-message-id" }
      const delivery = createEmailDelivery({
        mailer: {
          async trySend(message: MailerMessage) {
            sent.push(message)
            return accepted
          },
        },
        store: createPrismaEmailDeliveryStore(fake.delegate),
      })
      const message = { to: "lukasz@example.net", subject: "Welcome", text: "Welcome." }
      const key = { type: "welcome", dedupeKey: "welcome-user_1" }

      const first = await delivery.send(message, key)
      const second = await delivery.send(message, key)

      expect(first.status).toBe("sent")
      expect(second.status).toBe("duplicate")
      expect(sent).toHaveLength(1)
      expect(fake.rows[0]).toMatchObject({ status: "sent", providerMessageId: "ses-message-id" })
    })
  })

  describe("sad paths", () => {
    it("rethrows an error that is not a unique violation", async () => {
      const store = createPrismaEmailDeliveryStore({
        ...fake.delegate,
        async create() {
          throw new PrismaClientKnownRequestError("P1001")
        },
      })

      expect(store.create(pending)).rejects.toThrow("Prisma error P1001")
    })

    it("throws for a row with an unknown status", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      await store.create(pending)
      fake.rows[0] = { ...fake.rows[0]!, status: "queued" }

      expect(store.find("first-site-user_1")).rejects.toThrow('unknown status "queued"')
    })
  })

  describe("edge cases", () => {
    it("resolves undefined when another call created the key first", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      await store.create(pending)

      expect(await store.create(pending)).toBeUndefined()
    })

    it("resolves undefined for a key with no row", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)

      expect(await store.find("missing")).toBeUndefined()
    })

    it("refuses an update when another worker moved the row first", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      const row = await store.create(pending)
      const id = row?.id ?? ""
      await store.update(id, { status: "pending", attempts: 0 }, { status: "sending", attempts: 1 })

      const isUpdated = await store.update(
        id,
        { status: "pending", attempts: 0 },
        { status: "sending", attempts: 1 },
      )

      expect(isUpdated).toBe(false)
    })

    it("reads a String status column", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      await store.create(pending)
      fake.rows[0] = { ...fake.rows[0]!, status: "sent" as string }

      expect((await store.find("first-site-user_1"))?.status).toBe("sent")
    })
  })
})
