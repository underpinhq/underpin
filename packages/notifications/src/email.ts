import type { Addresses, EmailDeliveryKey, EmailDeliverySkip } from "@underpin/email"
import type {
  NotificationChannel,
  NotificationOutcome,
  NotificationRecipient,
} from "./notifications.js"
import { getUnsubscribeHeaders } from "./unsubscribe.js"

// What any message the channel sends has: a recipient and, optionally, headers.
export interface EmailChannelMessage {
  to: Addresses
  headers?: Readonly<Record<string, string>>
}

// `createEmailDelivery` from `@underpin/email` fits as is. Any object with the same two methods
// works too, such as a wrapper that adds tracing.
export interface EmailSender<Message> {
  send(message: Message, key: EmailDeliveryKey): Promise<NotificationOutcome>
  skip(input: EmailDeliverySkip): Promise<NotificationOutcome>
}

// `Omit` does not distribute over a union, so each message shape drops `to` on its own.
export type EmailContent<Message> = Message extends unknown ? Omit<Message, "to"> : never

function toAddress({ email, name }: NotificationRecipient): Addresses {
  return name ? { email, name } : email
}

// The email channel. A notification type's `email` builder returns the message without `to`,
// and the channel adds the recipient and, in an unsubscribable category, the one-click headers.
export function createEmailChannel<Message extends EmailChannelMessage>(
  sender: EmailSender<Message>,
): NotificationChannel<EmailContent<Message>> {
  return {
    async deliver({ type, dedupeKey, recipient, content, links }) {
      const headers = {
        ...content.headers,
        ...(links.unsubscribeUrl && getUnsubscribeHeaders(links.unsubscribeUrl)),
      }

      // The content is the message without `to`, so adding it back gives a whole message.
      const message = { ...content, to: toAddress(recipient), headers } as unknown as Message

      return await sender.send(message, { type, dedupeKey })
    },

    async skip({ type, dedupeKey, recipient, reason }) {
      return await sender.skip({ type, dedupeKey, to: recipient.email, reason })
    },
  }
}
