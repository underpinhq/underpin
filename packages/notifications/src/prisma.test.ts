import { beforeEach, describe, expect, it } from "bun:test"
import type { NotificationPreference } from "~/index"
import { createPrismaNotificationPreferenceStore } from "~/prisma"

interface Row extends NotificationPreference {
  owner: string
}

// An in-memory preference model whose owner column is `field`. `upsert` finds the row by the
// compound unique key Prisma names after the columns, and `findMany` returns only the selected
// fields, as Prisma does.
function createFakeDelegate<Field extends string>(field: Field) {
  const rows: Row[] = []
  const uniqueKey = `${field}_category_channel_scope`

  const delegate = {
    async findMany({ where }: { where: Record<string, string> }) {
      return rows
        .filter(row => row.owner === where[field])
        .map(({ category, channel, scope, enabled }) => ({ category, channel, scope, enabled }))
    },

    async upsert({
      where,
      create,
      update,
    }: {
      where: Record<string, Record<string, string>>
      create: Record<string, string | boolean>
      update: { enabled: boolean }
    }) {
      const key = where[uniqueKey]

      if (!key) {
        throw new Error(`Unknown argument in where: expected ${uniqueKey}.`)
      }

      const existing = rows.find(
        row =>
          row.owner === key[field] &&
          row.category === key.category &&
          row.channel === key.channel &&
          row.scope === key.scope,
      )

      if (existing) {
        existing.enabled = update.enabled
        return existing
      }

      const row = {
        owner: String(create[field]),
        category: String(create.category),
        channel: String(create.channel),
        scope: String(create.scope),
        enabled: Boolean(create.enabled),
      }
      rows.push(row)

      return row
    },
  }

  return { delegate, rows }
}

const preference = { category: "site-reports", channel: "email", scope: "", enabled: false }

describe("createPrismaNotificationPreferenceStore", () => {
  let fake: ReturnType<typeof createFakeDelegate<"userId">>

  beforeEach(() => {
    fake = createFakeDelegate("userId")
  })

  describe("happy paths", () => {
    it("inserts a preference and lists it for the user", async () => {
      const store = createPrismaNotificationPreferenceStore(fake.delegate)

      await store.set("user_1", preference)

      expect(await store.list("user_1")).toEqual([preference])
    })

    it("updates the existing row for the same category, channel and scope", async () => {
      const store = createPrismaNotificationPreferenceStore(fake.delegate)
      await store.set("user_1", preference)

      await store.set("user_1", { ...preference, enabled: true })

      expect(fake.rows).toHaveLength(1)
      expect(fake.rows[0]?.enabled).toBe(true)
    })

    it("reads and writes another owner column", async () => {
      const recipients = createFakeDelegate("recipientId")
      const store = createPrismaNotificationPreferenceStore(recipients.delegate, {
        userField: "recipientId",
      })

      await store.set("advertiser_1", preference)

      expect(await store.list("advertiser_1")).toEqual([preference])
      expect(recipients.rows[0]?.owner).toBe("advertiser_1")
    })
  })

  describe("edge cases", () => {
    it("keeps a scoped row apart from the row for every scope", async () => {
      const store = createPrismaNotificationPreferenceStore(fake.delegate)
      await store.set("user_1", preference)

      await store.set("user_1", { ...preference, scope: "site_1", enabled: true })

      expect(await store.list("user_1")).toHaveLength(2)
    })

    it("lists nothing for another user", async () => {
      const store = createPrismaNotificationPreferenceStore(fake.delegate)
      await store.set("user_1", preference)

      expect(await store.list("user_2")).toEqual([])
    })
  })
})
