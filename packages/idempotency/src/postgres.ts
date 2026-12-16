type Query = (sql: TemplateStringsArray, ...values: string[]) => PromiseLike<unknown>

/**
 * Pass a tagged query bound to the current transaction. Use READ COMMITTED and
 * read the receipt in a separate statement after the lock returns.
 */
export async function lockPostgres(
  query: Query,
  identity: string,
  mode: "wait" | "try" = "wait",
): Promise<boolean> {
  const rows =
    mode === "try"
      ? await query`SELECT pg_try_advisory_xact_lock(hashtextextended(${identity}, 0)) AS acquired`
      : await query`SELECT true AS acquired FROM pg_advisory_xact_lock(hashtextextended(${identity}, 0))`
  if (!Array.isArray(rows) || typeof rows[0]?.acquired !== "boolean") {
    throw new TypeError("Expected a PostgreSQL result with an acquired flag")
  }
  return rows[0].acquired
}
