import { setTimeout } from "node:timers/promises"
import { isRetryable, isSent, type MailerSendResult } from "./mailer.js"

export interface SendWithRetryOptions {
  // Waits before retries in milliseconds. Defaults to `[500, 1500]`.
  delaysMs?: readonly number[]
  sleep?: (ms: number) => Promise<unknown>
}

export interface RetryMailer<Message> {
  trySend(message: Message): Promise<MailerSendResult>
}

const DEFAULT_DELAYS_MS = [500, 1500]

// Returns the last result, even on failure. Retrying an ambiguous send can deliver a duplicate.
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
