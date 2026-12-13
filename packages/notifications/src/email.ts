import type { Addresses, EmailDeliveryKey, EmailDeliverySkip } from "@underpin/email"
import type {
  NotificationChannel,
  NotificationOutcome,
  NotificationRecipient,
} from "./notifications.js"
import { getUnsubscribeHeaders } from "./unsubscribe.js"

export interface EmailChannelMessage {
  to: Addresses
  headers?: Readonly<Record<string, string>>
  // A topic suppresses the channel's one-click headers because Chute adds its own.
  topic?: string
}

// Pass the result of `createEmailDelivery` from `@underpin/email` or a compatible sender.
export interface EmailSender<Message> {
  send(message: Message, key: EmailDeliveryKey): Promise<NotificationOutcome>
  skip(input: EmailDeliverySkip): Promise<NotificationOutcome>
}

// Distribute `Omit` over the union to preserve fields specific to each message type.
export type EmailContent<Message> = Message extends unknown ? Omit<Message, "to"> : never

export interface EmailChannelOptions {
  // For Chute, use the category ID as the default topic when users can unsubscribe.
  topics?: boolean
}

function toAddress({ email, name }: NotificationRecipient): Addresses {
  return name ? { email, name } : email
}

// Builders omit `to`. The channel adds the recipient and handles one-click unsubscribe.
export function createEmailChannel<Message extends EmailChannelMessage>(
  sender: EmailSender<Message>,
  { topics = false }: EmailChannelOptions = {},
): NotificationChannel<EmailContent<Message>> {
  return {
    async deliver({ type, category, dedupeKey, recipient, content, links }) {
      const topic = content.topic ?? (topics && links.unsubscribeUrl ? category : undefined)
      const headers = {
        ...content.headers,
        ...(links.unsubscribeUrl &&
          topic === undefined &&
          getUnsubscribeHeaders(links.unsubscribeUrl)),
      }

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
