import { setTimeout } from "node:timers/promises"
import { isRetryable, isSent, type MailerSendResult } from "./mailer.js"

export interface SendWithRetryOptions {
  // The waits before each further try. Defaults to 500 ms and 1.5 s: three tries within about
  // two seconds, short enough for a reader waiting on a sign-in link.
  delaysMs?: readonly number[]
  // Waits the given milliseconds. Tests pass a stub.
  sleep?: (ms: number) => Promise<unknown>
}

// Any mailer works: `createMailer`, `createReactMailer` or a wrapper around either.
export interface RetryMailer<Message> {
  trySend(message: Message): Promise<MailerSendResult>
}

const DEFAULT_DELAYS_MS = [500, 1500]

// Sends one email now and tries again after each delay while the failure is retryable. Resolves
// the last result and never throws for a failed send. A retry after an `ambiguous` result can
// deliver a second copy, which beats a sign-in link that never arrives.
export async function sendWithRetry<Message>(
  mailer: RetryMailer<Message>,
  message: Message,
  { delaysMs = DEFAULT_DELAYS_MS, sleep = setTimeout }: SendWithRetryOptions = {},
): Promise<MailerSendResult> {
  let result = await mailer.trySend(message)

  for (const delay of delaysMs) {
    if (isSent(result) || !isRetryable(result)) {
      break
    }

    await sleep(delay)
    result = await mailer.trySend(message)
  }

  return result
}
