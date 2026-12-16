import assert from "node:assert/strict"
import type { Outcome } from "./index"

export interface RetryFixture<Value> {
  /** Use a fresh identity. Both calls must use the same scope and key. */
  request: (input: "original" | "changed") => Promise<Outcome<Value>>
  /** Count committed business writes and winner-only effects for this fixture. */
  counts: () => Promise<{ writes: number; effects: number }>
  mode?: "wait" | "try"
}

/** Exercise racing creates, a lost response and a key reused with changed input. */
export async function assertRetryContract<Value>({
  request,
  counts,
  mode = "wait",
}: RetryFixture<Value>): Promise<void> {
  const calls = await Promise.all([request("original"), request("original")])
  const winner = calls.find(result => result.kind === "created")
  assert.ok(winner, "Expected one committed write")
  const other = calls.find(result => result !== winner)
  assert.ok(
    other?.kind === "replayed" || (mode === "try" && other?.kind === "busy"),
    "Expected a replay or a busy key",
  )
  if (other.kind === "replayed") assert.deepEqual(other.value, winner.value)

  const retry = await request("original")
  assert.equal(retry.kind, "replayed")
  assert.deepEqual(retry.value, winner.value)
  assert.equal((await request("changed")).kind, "conflict")
  assert.deepEqual(await counts(), { writes: 1, effects: 1 })
}
