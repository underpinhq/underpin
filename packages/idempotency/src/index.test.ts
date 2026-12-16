import { expect, test } from "bun:test"
import { runOnce, type Operation } from "./index"
import { assertRetryContract } from "./testing"

interface Receipt {
  input: string
  snapshot: string
  expiresAt: number
}

interface State {
  rows: string[]
  receipt: Receipt | null
}

function fixture() {
  let state: State = { rows: [], receipt: null }
  let now = 0
  let allowed = true
  let effects = 0
  let queue = Promise.resolve()

  function operation(input: string): Operation<State, Receipt, string> {
    return {
      async transaction(run) {
        const previous = queue
        const { promise, resolve } = Promise.withResolvers<void>()
        queue = promise
        await previous
        try {
          const draft = structuredClone(state)
          const result = await run(draft)
          state = draft
          return result
        } finally {
          resolve()
        }
      },
      lock: async () => true,
      find: async tx => {
        if (!allowed) throw new Error("Access denied")
        return tx.receipt
      },
      matches: receipt => receipt.input === input,
      expired: receipt => receipt.expiresAt <= now,
      replay: async (_, receipt) => ({ kind: "replayed", value: receipt.snapshot }),
      write: async tx => {
        tx.rows.push(input)
        return input
      },
      save: async (tx, snapshot) => {
        tx.receipt = { input, snapshot, expiresAt: now + 10 }
      },
    }
  }

  return {
    async request(input: string, overrides: Partial<Operation<State, Receipt, string>> = {}) {
      const result = await runOnce({ ...operation(input), ...overrides })
      if (result.kind === "created") effects++
      return result
    },
    counts: async () => ({ writes: state.rows.length, effects }),
    state: () => state,
    revoke() {
      allowed = false
    },
    expire() {
      now = 10
    },
  }
}

test("replays the committed snapshot after edits and checks access on every retry", async () => {
  const app = fixture()
  await assertRetryContract(app)
  app.state().rows[0] = "edited"
  expect(await app.request("original")).toEqual({ kind: "replayed", value: "original" })
  const waiting = app.request("original", {
    lock: async () => {
      app.revoke()
      return true
    },
  })
  await expect(waiting).rejects.toThrow("Access denied")
  expect(app.state().receipt?.snapshot).toBe("original")
  expect(await app.counts()).toEqual({ writes: 1, effects: 1 })
})

test("busy keys do not read or write receipts", async () => {
  const app = fixture()
  const result = await app.request("original", {
    lock: async () => false,
    find: async () => {
      throw new Error("Unexpected receipt read")
    },
  })
  expect(result.kind).toBe("busy")
  expect(await app.counts()).toEqual({ writes: 0, effects: 0 })
})

test("a failed replacement keeps the old receipt and rolls back the write", async () => {
  const app = fixture()
  await app.request("original")
  app.expire()
  await expect(
    app.request("changed", {
      save: async (tx, _, previous) => {
        expect(previous?.input).toBe("original")
        tx.receipt = null
        throw new Error("Save failed")
      },
    }),
  ).rejects.toThrow("Save failed")
  expect(app.state().receipt?.input).toBe("original")
  expect(await app.counts()).toEqual({ writes: 1, effects: 1 })
  expect(await app.request("changed")).toEqual({ kind: "created", value: "changed" })
})

test("only confirmed deletion allows replacement, after comparing input", async () => {
  const app = fixture()
  await app.request("original")
  app.state().rows.pop()
  function retry(input: string) {
    return app.request(input, {
      replay: async (tx, receipt) =>
        tx.rows.length ? { kind: "replayed", value: receipt.snapshot } : { kind: "replace" },
    })
  }
  expect((await retry("changed")).kind).toBe("conflict")
  await expect(
    app.request("original", {
      replay: async () => {
        throw new Error("Lookup failed")
      },
    }),
  ).rejects.toThrow("Lookup failed")
  expect(await app.counts()).toEqual({ writes: 0, effects: 1 })
  const results = await Promise.all([retry("original"), retry("original")])
  expect(results.map(result => result.kind).sort()).toEqual(["created", "replayed"])
  expect(await app.counts()).toEqual({ writes: 1, effects: 2 })
})
