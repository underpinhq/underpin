// Import the renderer directly to avoid loading the components and CLI.
import { render } from "@react-email/render"
import type { ReactElement } from "react"
import {
  createMailer,
  getSentResult,
  type MailerFailedResult,
  type MailerMessage,
  type MailerOptions,
  type MailerSendResult,
  type MailerSentResult,
} from "./mailer.js"

export { composeEmail } from "./template.js"
export type { ComposedEmail, EmailTemplate } from "./template.js"

type PlainTextRenderOptions = Extract<
  NonNullable<Parameters<typeof render>[1]>,
  { plainText?: true; unstableTextConversion?: false }
>

export type PlainTextOptions = NonNullable<PlainTextRenderOptions["htmlToTextOptions"]>

export interface RenderOptions {
  // Wrap every template in a shared layout or context provider.
  wrap?: (element: ReactElement) => ReactElement
  // `html-to-text` selectors override React Email defaults for matching elements.
  plainText?: PlainTextOptions
}

export interface ReactMailerOptions extends MailerOptions {
  render?: RenderOptions
}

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

export async function renderEmail(
  element: ReactElement,
  { wrap, plainText }: RenderOptions = {},
): Promise<RenderedEmail> {
  const template = wrap ? wrap(element) : element
  const [html, text] = await Promise.all([
    render(template),
    render(template, { plainText: true, htmlToTextOptions: plainText }),
  ])

  return { html, text }
}

// Renders `react` to HTML and plain text. Pre-rendered messages pass through unchanged.
export function createReactMailer(options: ReactMailerOptions): ReactMailer {
  const mailer = createMailer(options)
  const logger = options.logger ?? console

  async function trySend(message: ReactMailerMessage): Promise<MailerSendResult> {
    if (!isReactMessage(message)) {
      return await mailer.trySend(message)
    }

    const { react, ...envelope } = message
    let rendered: RenderedEmail

    try {
      rendered = await renderEmail(react, options.render)
    } catch (error) {
      const failure = getRenderFailure()

      // The error message can expose template data. Log only the name.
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
    return getSentResult(await trySend(message))
  }

  return { send, trySend }
}
