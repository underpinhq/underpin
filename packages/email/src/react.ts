import type { ReactElement } from "react"
import { render } from "react-email"
import {
  createMailer,
  EmailSendError,
  isSent,
  type MailerFailedResult,
  type MailerMessage,
  type MailerOptions,
  type MailerSendResult,
  type MailerSentResult,
} from "./mailer.js"

export interface RenderedEmail {
  html: string
  text: string
}

export interface ReactEmailMessage extends Omit<MailerMessage, "html" | "text"> {
  react: ReactElement
  html?: never
  text?: never
}

export type ReactMailerMessage = MailerMessage | ReactEmailMessage

export interface ReactMailer {
  send(message: ReactMailerMessage): Promise<MailerSentResult>
  trySend(message: ReactMailerMessage): Promise<MailerSendResult>
}

function getRenderFailure(): MailerFailedResult {
  return {
    status: "rejected",
    error: { code: "invalid-message", message: "The email could not be rendered." },
  }
}

function isReactMessage(message: ReactMailerMessage): message is ReactEmailMessage {
  return "react" in message && message.react !== undefined
}

// Renders a React Email element to the HTML and plain-text parts of one email.
export async function renderEmail(element: ReactElement): Promise<RenderedEmail> {
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })])

  return { html, text }
}

// A mailer whose messages take a `react` element in place of `html` and `text`.
// Messages with `html` or `text` pass through unchanged.
export function createReactMailer(options: MailerOptions): ReactMailer {
  const mailer = createMailer(options)
  const logger = options.logger ?? console

  async function trySend(message: ReactMailerMessage): Promise<MailerSendResult> {
    if (!isReactMessage(message)) {
      return await mailer.trySend(message)
    }

    const { react, ...envelope } = message
    let rendered: RenderedEmail

    try {
      rendered = await renderEmail(react)
    } catch (error) {
      const failure = getRenderFailure()

      // Only the error's name reaches the log, because its message can quote template data.
      logger.warn("Email send failed", {
        status: failure.status,
        code: failure.error.code,
        renderError: error instanceof Error ? error.name : typeof error,
      })

      return failure
    }

    return await mailer.trySend({ ...envelope, ...rendered })
  }

  async function send(message: ReactMailerMessage): Promise<MailerSentResult> {
    const result = await trySend(message)

    if (!isSent(result)) {
      throw new EmailSendError(result)
    }

    return result
  }

  return { send, trySend }
}
