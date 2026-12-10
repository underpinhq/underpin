// `react-email` re-exports `render` from this package. Its root also loads its components and
// CLI, which took about 190 ms per import against 20 ms for `@react-email/render` alone.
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

// The `react-email` render options that take `htmlToTextOptions`.
type PlainTextRenderOptions = Extract<
  NonNullable<Parameters<typeof render>[1]>,
  { plainText?: true; unstableTextConversion?: false }
>

// Options for `html-to-text`, which turns the rendered HTML into the plain-text part.
export type PlainTextOptions = NonNullable<PlainTextRenderOptions["htmlToTextOptions"]>

export interface RenderOptions {
  // Wraps every template before rendering, such as in a context provider or a shared layout.
  wrap?: (element: ReactElement) => ReactElement
  // Passed to `html-to-text` for the plain-text part. `react-email` adds `selectors` after its
  // own defaults, so a selector here overrides the default for the same element.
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

// Renders a React Email element to the HTML and plain-text parts of one email.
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

// A mailer whose messages take a `react` element in place of `html` and `text`.
// Messages with `html` or `text` pass through unchanged.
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
    return getSentResult(await trySend(message))
  }

  return { send, trySend }
}
