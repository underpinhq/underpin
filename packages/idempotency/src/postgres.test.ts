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
    const table = db(`receipts_${crypto.randomUUID().replaceAll("-", "")}`)
    const identity = crypto.randomUUID()
    let effects = 0

    async function request(client: SQL, input: string, fail = false) {
      const result = await runOnce<TransactionSQL, { input: string; id: number }, number>({
        transaction: run => client.begin(run),
        lock: tx => lockPostgres(tx, identity),
        find: async tx => {
          const [row] = await tx`SELECT input, id FROM ${table} WHERE input IS NOT NULL`
          return row ?? null
        },
        matches: row => row.input === input,
        replay: async (_, row) => ({ kind: "replayed", value: row.id }),
        write: async tx => {
          const [row] = await tx`INSERT INTO ${table} DEFAULT VALUES RETURNING id`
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
      await db`CREATE TABLE ${table} (id serial PRIMARY KEY, input text UNIQUE)`
      await db.begin(async tx => {
        expect(await lockPostgres(tx, identity)).toBe(true)
        await replica.begin(async other => {
          expect(await lockPostgres(other, identity, "try")).toBe(false)
          expect(await lockPostgres(other, `${identity}-other`, "try")).toBe(true)
        })
      })
      await expect(request(db, "original", true)).rejects.toThrow("receipt unavailable")
      let next = 0
      await assertRetryContract({
        request: input => request(next++ % 2 ? replica : db, input),
        counts: async () => {
          const [row] = await replica`SELECT count(*)::int AS writes FROM ${table}`
          return { writes: row.writes, effects }
        },
      })
      await db.close()
      const result = await request(replica, "original")
      expect(result.kind).toBe("replayed")
    } finally {
      await replica`DROP TABLE IF EXISTS ${table}`
      await Promise.all([db.close(), replica.close()])
    }
  },
)
