import { expect, test } from "bun:test"
import { SQL, type TransactionSQL } from "bun"
import { runOnce } from "./index"
import { lockPostgres } from "./postgres"
import { assertRetryContract } from "./testing"

const url = process.env.IDEMPOTENCY_TEST_DATABASE_URL

test("rejects unexpected query results before the business write", async () => {
  await expect(lockPostgres(async () => [], "fixture")).rejects.toThrow("acquired")
})

test.if(!!url)(
  "coordinates independent PostgreSQL sessions and rolls back failed receipts",
  async () => {
    if (!url) throw new Error("Missing test database URL")
    const db = new SQL(url)
    const replica = new SQL(url)
    const restarted = new SQL(url)
    const table = db(`receipts_${crypto.randomUUID().replaceAll("-", "")}`)
    const key = crypto.randomUUID()
    const identity = `first:${key}`
    let effects = 0

    async function request(client: SQL, input: string, scope = "first", fail = false) {
      const result = await runOnce<TransactionSQL, { input: string; id: number }, number>({
        transaction: run => client.begin(run),
        lock: tx => lockPostgres(tx, `${scope}:${key}`),
        find: async tx => {
          const [row] =
            await tx`SELECT input, id FROM ${table} WHERE scope = ${scope} AND key = ${key}`
          return row ?? null
        },
        matches: row => row.input === input,
        replay: async (_, row) => ({ kind: "replayed", value: row.id }),
        write: async tx => {
          const [row] =
            await tx`INSERT INTO ${table} (scope, key) VALUES (${scope}, ${key}) RETURNING id`
          return row.id
        },
        save: async (tx, id) => {
          if (fail) throw new Error("receipt unavailable")
          await tx`UPDATE ${table} SET input = ${input} WHERE id = ${id}`
        },
      })
      if (result.kind === "created") effects++
      return result
    }

    try {
      await db`CREATE TABLE ${table} (
        id serial PRIMARY KEY, scope text NOT NULL, key text NOT NULL, input text, UNIQUE (scope, key)
      )`
      await db.begin(async tx => {
        expect(await lockPostgres(tx, identity)).toBe(true)
        await replica.begin(async other => {
          expect(await lockPostgres(other, identity, "try")).toBe(false)
          expect(await lockPostgres(other, `${identity}-other`, "try")).toBe(true)
        })
      })
      await expect(request(db, "original", "first", true)).rejects.toThrow("receipt unavailable")
      let next = 0
      await assertRetryContract({
        request: input => request(next++ % 2 ? replica : db, input),
        counts: async () => {
          const [row] = await replica`SELECT count(*)::int AS writes FROM ${table}`
          return { writes: row.writes, effects }
        },
      })
      const first = await request(db, "original")
      const second = await request(replica, "original", "second")
      expect(second.kind).toBe("created")
      await Promise.all([db.close(), replica.close()])

      expect(await request(restarted, "original")).toEqual(first)
      const other = await request(restarted, "original", "second")
      expect(other.kind).toBe("replayed")
      expect(other).not.toEqual(first)
    } finally {
      try {
        await restarted`DROP TABLE IF EXISTS ${table}`
      } finally {
        await Promise.all([db.close(), replica.close(), restarted.close()])
      }
    }
  },
)
