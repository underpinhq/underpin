import { beforeEach, describe, expect, it } from "bun:test"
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
      expect(await store.find("missing")).toBeUndefined()
    })

    it("updates a row only while it has the expected status and attempts", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      const row = await store.create(pending)
      const id = row?.id ?? ""
      const expected = { status: "pending" as const, attempts: 0 }
      const data = { status: "sending" as const, attempts: 1 }

      const first = await store.update(id, expected, data)
      const second = await store.update(id, expected, data)

      expect([first, second]).toEqual([true, false])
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
  })

  describe("sad paths", () => {
    it("rethrows an error that is not a unique violation", async () => {
      const store = createPrismaEmailDeliveryStore({
        ...fake.delegate,
        async create() {
          throw new PrismaClientKnownRequestError("P1001")
        },
      })

      await expect(store.create(pending)).rejects.toThrow("Prisma error P1001")
    })

    it("throws for a row with an unknown status", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      await store.create(pending)
      fake.rows[0] = { ...fake.rows[0]!, status: "queued" }

      await expect(store.find("first-site-user_1")).rejects.toThrow('unknown status "queued"')
    })
  })

  describe("edge cases", () => {
    it("resolves undefined when another call created the key first", async () => {
      const store = createPrismaEmailDeliveryStore(fake.delegate)
      await store.create(pending)

      expect(await store.create(pending)).toBeUndefined()
    })
  })
})
