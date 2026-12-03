import type { Addresses, EmailDeliveryKey, EmailDeliverySkip } from "@underpin/email"
import type {
  NotificationChannel,
  NotificationOutcome,
  NotificationRecipient,
} from "./notifications.js"
import { getUnsubscribeHeaders } from "./unsubscribe.js"

// What any message the channel sends has: a recipient and, optionally, headers and a topic.
export interface EmailChannelMessage {
  to: Addresses
  headers?: Readonly<Record<string, string>>
  // The Chute topic, for a transport that sends it, such as Chute's.
  topic?: string
}

// `createEmailDelivery` from `@underpin/email` fits as is. Any object with the same two methods
// works too, such as a wrapper that adds tracing.
export interface EmailSender<Message> {
  send(message: Message, key: EmailDeliveryKey): Promise<NotificationOutcome>
  skip(input: EmailDeliverySkip): Promise<NotificationOutcome>
}

// `Omit` does not distribute over a union, so each message shape drops `to` on its own.
export type EmailContent<Message> = Message extends unknown ? Omit<Message, "to"> : never

export interface EmailChannelOptions {
  // Names each unsubscribable category's email with a topic of the same key, unless the content
  // sets its own. Set it when Chute sends the email.
  topics?: boolean
}

function toAddress({ email, name }: NotificationRecipient): Addresses {
  return name ? { email, name } : email
}

// The email channel. A notification type's `email` builder returns the message without `to`,
// and the channel adds the recipient and, in an unsubscribable category, the one-click headers.
// A message with a topic gets no headers, since Chute adds its own for the topic.
export function createEmailChannel<Message extends EmailChannelMessage>(
  sender: EmailSender<Message>,
  { topics = false }: EmailChannelOptions = {},
): NotificationChannel<EmailContent<Message>> {
  return {
    async deliver({ type, category, dedupeKey, recipient, content, links }) {
      // Only an unsubscribable category gets an unsubscribe link.
      const topic = content.topic ?? (topics && links.unsubscribeUrl ? category : undefined)
      const headers = {
        ...content.headers,
        ...(links.unsubscribeUrl &&
          topic === undefined &&
          getUnsubscribeHeaders(links.unsubscribeUrl)),
      }

      // The content is the message without `to`, so adding it back gives a whole message.
      const message = {
        ...content,
        to: toAddress(recipient),
        headers,
        ...(topic !== undefined && { topic }),
      } as unknown as Message

      return await sender.send(message, { type, dedupeKey })
    },

    async skip({ type, dedupeKey, recipient, reason }) {
      return await sender.skip({ type, dedupeKey, to: recipient.email, reason })
    },
  }
}
