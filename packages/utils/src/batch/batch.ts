import { chunk } from "../array/array.js"
import { toError } from "../errors/errors.js"
import { sleep } from "../helpers/helpers.js"

export interface ProcessBatchProgress {
  /** The 1-based index of the batch that just finished. */
  batch: number
  totalBatches: number
  /** Items processed across all batches so far. */
  completed: number
  /** Total items across all batches. */
  total: number
}

export interface ProcessBatchOptions {
  /** The number of items in each batch. Must be at least 1. */
  batchSize: number
  /** The maximum number of items processed at once within a batch. Defaults to `batchSize`. */
  concurrency?: number
  /** Milliseconds to wait between batches. Defaults to 0. */
  delay?: number
  /** Called after each batch finishes. */
  onProgress?: (progress: ProcessBatchProgress) => void
}

async function processWithConcurrency<T, R>(
  items: readonly T[],
  processor: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  const results = Array.from<R>({ length: items.length })
  let next = 0

  async function worker() {
    while (next < items.length) {
      const index = next++
      results[index] = await processor(items[index]!)
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, items.length))
  await Promise.all(Array.from({ length: workerCount }, worker))

  return results
}

/**
 * Limits concurrency within each batch and returns results in input order.
 * Use `delay` between batches to respect rate limits. A processor failure rejects the call.
 * @throws {RangeError} If the input has items and `batchSize` is below 1 or `NaN`.
 */
export async function processBatch<T, R>(
  items: readonly T[],
  processor: (item: T) => Promise<R>,
  options: ProcessBatchOptions,
): Promise<R[]> {
  const { batchSize, concurrency = batchSize, delay = 0, onProgress } = options

  if (items.length === 0) return []

  const results: R[] = []
  const batches = chunk(items, batchSize)

  for (const [index, batch] of batches.entries()) {
    const batchResults = await processWithConcurrency(batch, processor, concurrency)
    results.push(...batchResults)

    onProgress?.({
      batch: index + 1,
      totalBatches: batches.length,
      completed: results.length,
      total: items.length,
    })

    if (delay > 0 && index < batches.length - 1) {
      await sleep(delay)
    }
  }

  return results
}

export type BatchResult<T, R> =
  | { status: "fulfilled"; item: T; value: R }
  | { status: "rejected"; item: T; error: Error }

export interface ProcessBatchSettledOptions<T> extends ProcessBatchOptions {
  /** Called with each failure as it happens. */
  onError?: (error: Error, item: T) => void
}

/**
 * Like {@link processBatch}, but continues after processor failures.
 * Returns one result per item in input order. Each result includes the item for retries.
 * @example
 * const results = await processBatchSettled(tools, refreshTool, { batchSize: 10 })
 * const failed = results.filter(result => result.status === "rejected")
 */
export async function processBatchSettled<T, R>(
  items: readonly T[],
  processor: (item: T) => Promise<R>,
  options: ProcessBatchSettledOptions<T>,
): Promise<BatchResult<T, R>[]> {
  const { onError } = options

  async function settle(item: T): Promise<BatchResult<T, R>> {
    try {
      return { status: "fulfilled", item, value: await processor(item) }
    } catch (thrown) {
      const error = toError(thrown)
      onError?.(error, item)
      return { status: "rejected", item, error }
    }
  }

  return processBatch(items, settle, options)
}
