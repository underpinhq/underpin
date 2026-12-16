# @underpin/idempotency

A client can lose the response after a successful write. Give each intended operation a key. On a retry, return the response you saved in the same transaction as the write.

Use `runOnce` for operations that can commit to one database. The package has no database driver or web framework dependency. It ships ES modules for Node.js 22.12 and later and Bun.

## Store the result

Check current permissions and resolve the workspace before looking up a receipt. A receipt records the identity, request fingerprint and original result. Make the identity unique in the database. For example, combine a stable credential ID, workspace ID and digest of the retry key. Keep the route and input in the fingerprint so changing them under the same key returns a conflict.

The example uses a transaction client with a tagged query method. Pass the same client to every database operation. The application supplies the transaction, receipt table and types.

```ts
import { runOnce, type Operation } from "@underpin/idempotency"
import { lockPostgres } from "@underpin/idempotency/postgres"

interface Receipt {
  fingerprint: string
  response: { id: string }
  expiresAt: Date
}

interface Transaction {
  query: (sql: TemplateStringsArray, ...values: string[]) => Promise<unknown>
  find: (identity: string) => Promise<Receipt | null>
  create: () => Promise<Receipt["response"]>
  save: (identity: string, receipt: Receipt, previous: Receipt | null) => Promise<void>
}

function createOnce(
  transaction: Operation<Transaction, Receipt, Receipt["response"]>["transaction"],
  identity: string,
  fingerprint: string,
) {
  return runOnce<Transaction, Receipt, Receipt["response"]>({
    transaction,
    lock: tx => lockPostgres(tx.query.bind(tx), identity),
    find: tx => tx.find(identity),
    expired: receipt => receipt.expiresAt.getTime() <= Date.now(),
    matches: receipt => receipt.fingerprint === fingerprint,
    replay: async (_, receipt) => ({ kind: "replayed", value: receipt.response }),
    write: tx => tx.create(),
    save: (tx, response, previous) =>
      tx.save(identity, { fingerprint, response, expiresAt: new Date(Date.now() + 86_400_000) }, previous),
  })
}
```

With Prisma, pass `run => db.$transaction(run)` and `tx.$queryRaw.bind(tx)`. With Bun SQL, pass `run => sql.begin(run)` and use the transaction itself as the tagged query.

Use PostgreSQL `READ COMMITTED`. The lock covers the first call, when no receipt exists yet. The next statement reads the latest committed receipt. Keep the same lock identity across replicas and releases. Use a digest if query logs might expose a key. A lock collision can delay another request, so always read by the full unique identity.

- `created` carries the committed result. Only this caller should announce the write.
- `replayed` carries the original snapshot, including any status or headers you chose to save.
- `conflict` means the input changed or the product declined replay.
- `busy` means the lock or an earlier claim prevented execution. Pass `"try"` as the third argument to `lockPostgres` for an immediate answer. The default waits. A busy lock alone cannot tell you what input another transaction is using.

Throw on a failed write, failed validation or failed receipt save. Let the transaction roll back before mapping an error to a response. Returning a rendered error from `write` would commit it. The package passes exceptions through. Sanitize database and decoding errors before logging. Never log keys, request bodies or saved responses.

## Choose a replay policy

Keep the snapshot independent of later edits. Validate the stored format on read. If access can change while waiting for a lock, check access again inside the transaction. Use a stable grant ID across credential refreshes. Invalidate receipts when the grant ends.

The example expires receipts after 24 hours. Omit `expired` to replay until cleanup removes the receipt. An expired receipt skips input comparison. For an unexpired match, `replay` can return `{ kind: "replace" }` after the product confirms deletion in the same workspace and transaction. A timeout, a denied read or a missing route proves nothing about deletion. Keep a public conflict separate from any trusted internal replacement policy.

In `save`, insert when `previous` is null. Otherwise condition the replacement on the exact row or generation you read. Throw if the condition fails. Never overwrite another winner. During migration, preserve existing digests and serialized answers. Drain writers that use incompatible locks. Reconcile unfinished claims before retrying a write that may already have committed.

## HTTP and tool calls

Import `parseIdempotencyKey`, `IDEMPOTENCY_KEY`, `markReplayed` and `isReplayed` from `@underpin/idempotency/http`. Pass the header value to the parser. A missing key lets an optional route run normally. Empty values and values longer than 255 characters are invalid by default. Mark successful replays with `Idempotent-Replayed: true`. Exclude secrets and responses marked `no-store` from storage.

`requestFingerprint(method, target, body, secret?)` hashes the method, a space, the resolved path with query, a newline and the exact body using SHA-256. Pass a dedicated secret to use HMAC-SHA-256 for sensitive input. Keep the secret stable across replicas. Use `stableJson` from the root module on parsed JSON when field order should be immaterial. Array order still matters.

Prefer a caller-supplied request ID when two identical creates can be intentional. If a tool client changes its call ID on retries, `retryKey(prefix, method, target, body, hash?)` combines the prefix, a colon and the request digest. Resolve workspace defaults before hashing. Never trust a key prefix as proof of origin.

## External work

Prepare remote media outside the transaction. Recheck the receipt under the lock before using prepared files. If preparation fails, check whether a competing request already committed. Discard files only after confirming the attempt lost or rolled back. If commit acknowledgement was lost, reconcile ownership before cleanup.

For durable delivery, insert an outbox row or enqueue a job in the same database transaction. A process can stop between commit and an in-memory announcement. Give a downstream provider its own retry key. Keep event deduplication and acknowledgements tied to the delivery protocol.

## Test an integration

Import `assertRetryContract` from `@underpin/idempotency/testing`. Supply a fresh scope and key for each fixture. Its `request` callback accepts `"original"` or `"changed"` and returns an outcome. Its `counts` callback returns committed `writes` and `effects`. The helper checks concurrent creates, a retry after a lost response and changed input. Set `mode: "try"` to allow a busy result during contention.

Run the package tests with `bun test` in this directory. Set `IDEMPOTENCY_TEST_DATABASE_URL` to a disposable PostgreSQL database to exercise separate connections and rollback. The database test creates and removes its own table.
