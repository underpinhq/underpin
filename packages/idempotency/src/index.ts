export { stableJson } from "./json"

export type Replay<Value> =
  | { kind: "replayed"; value: Value }
  | { kind: "busy" }
  | { kind: "conflict" }

export type Outcome<Value> = Replay<Value> | { kind: "created"; value: Value }

export interface Operation<Tx, Receipt, Value> {
  /** Resolve only after commit. Any thrown error must roll back the transaction. */
  transaction: (run: (tx: Tx) => Promise<Outcome<Value>>) => Promise<Outcome<Value>>
  /** Lock the exact receipt identity, even when the receipt doesn't exist yet. */
  lock: (tx: Tx) => Promise<boolean>
  find: (tx: Tx) => Promise<Receipt | null>
  expired?: (receipt: Receipt) => boolean
  matches: (receipt: Receipt) => boolean
  /** Only request replacement after confirming the old result can be discarded. */
  replay: (tx: Tx, receipt: Receipt) => Promise<Replay<Value> | { kind: "replace" }>
  write: (tx: Tx) => Promise<Value>
  /** Insert or conditionally replace the exact receipt read under the lock. */
  save: (tx: Tx, value: Value, previous: Receipt | null) => Promise<void>
}

/** Run after authorization. Only the caller that receives "created" should announce the write. */
export function runOnce<Tx, Receipt, Value>(
  op: Operation<Tx, Receipt, Value>,
): Promise<Outcome<Value>> {
  return op.transaction(async tx => {
    if (!(await op.lock(tx))) return { kind: "busy" }

    const previous = await op.find(tx)
    if (previous !== null && !op.expired?.(previous)) {
      if (!op.matches(previous)) return { kind: "conflict" }
      const decision = await op.replay(tx, previous)
      if (decision.kind !== "replace") return decision
    }

    const value = await op.write(tx)
    await op.save(tx, value, previous)
    return { kind: "created", value }
  })
}
