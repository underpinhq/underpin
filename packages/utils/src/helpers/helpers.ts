/** Waits `delay` milliseconds. */
export function sleep(delay: number): Promise<void> {
  return new Promise<void>(resolve => setTimeout(resolve, delay))
}

/** Use as a type guard in `filter` to drop falsy values. */
export function isTruthy<T>(value?: T | undefined | null | false): value is T {
  return !!value
}

export interface Success<T> {
  data: T
  error: null
}

export interface Failure<E> {
  data: null
  error: E
}

/** Check `error` to narrow the result of {@link tryCatch}. */
export type Result<T, E = Error> = Success<T> | Failure<E>

/** Returns `{ data, error: null }` on success or `{ data: null, error }` on rejection. */
export async function tryCatch<T, E = Error>(promise: Promise<T>): Promise<Result<T, E>> {
  try {
    const data = await promise
    return { data, error: null }
  } catch (error) {
    return { data: null, error: error as E }
  }
}

/**
 * Rejects with an `Error` after `ms` milliseconds. The original promise keeps running.
 * The timer clears on settlement. The default message is `Timed out after {ms}ms`.
 * @example
 * const response = await withTimeout(fetch(url), 5000, "Health check timed out")
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message = `Timed out after ${ms}ms`,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })

  try {
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Aborts after `ms` milliseconds or when the caller's signal aborts, whichever comes first.
 * @example
 * await fetch(url, { signal: timeoutSignal(4 * SECOND_MS, request.signal) })
 */
export function timeoutSignal(ms: number, signal?: AbortSignal): AbortSignal {
  const deadline = AbortSignal.timeout(ms)
  return signal ? AbortSignal.any([signal, deadline]) : deadline
}

export interface RetryOptions {
  /**
   * Retries after the first attempt. Defaults to 3.
   * Use `Infinity` to rely on `timeout`, `deadline` or `signal` alone.
   */
  retries?: number
  /** Initial wait in milliseconds. Defaults to 0. */
  delay?: number
  /** Multiplier for successive waits. Defaults to 2. */
  factor?: number
  /** Cap per wait in milliseconds, after applying `factor`. Uncapped by default. */
  maxDelay?: number
  /**
   * Milliseconds from the call to {@link retry}. Use {@link withTimeout} for an
   * individual attempt that could hang.
   */
  timeout?: number
  /**
   * Unix time in milliseconds, useful for sharing a deadline across calls.
   * The earlier of `deadline` and `timeout` applies.
   */
  deadline?: number
  /** Aborting stops retries and interrupts waits with `signal.reason`. */
  signal?: AbortSignal
  /**
   * Return false to rethrow immediately. Retries all errors by default.
   * The first retry is numbered 1.
   */
  shouldRetry?: (error: unknown, attempt: number) => boolean
  /** Runs before the wait for each retry. */
  onRetry?: (error: unknown, attempt: number) => void
}

function abortableSleep(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort)
      resolve()
    }, delay)

    function onAbort() {
      clearTimeout(timer)
      reject(signal.reason)
    }

    signal.addEventListener("abort", onAbort, { once: true })
  })
}

/**
 * Retries failures with exponential backoff. Rethrows the last error when retries
 * run out or the next wait would exceed the time budget. Neither the budget nor
 * an abort signal interrupts an attempt in progress.
 * @example
 * await retry(connect, { retries: Infinity, delay: 100, maxDelay: 1000, timeout: 15_000 })
 */
export async function retry<T>(callback: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const {
    retries = 3,
    delay = 0,
    factor = 2,
    maxDelay = Infinity,
    timeout,
    deadline,
    signal,
    shouldRetry,
    onRetry,
  } = options

  const budgetEndsAt = Math.min(
    deadline ?? Infinity,
    timeout === undefined ? Infinity : Date.now() + timeout,
  )

  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted()

    try {
      return await callback()
    } catch (error) {
      signal?.throwIfAborted()
      if (attempt >= retries) throw error
      if (shouldRetry && !shouldRetry(error, attempt + 1)) throw error

      const wait = Math.min(delay * factor ** attempt, maxDelay)
      if (Date.now() + wait > budgetEndsAt) throw error

      onRetry?.(error, attempt + 1)
      if (wait > 0) await (signal ? abortableSleep(wait, signal) : sleep(wait))
    }
  }
}
