import type { EmailSendOutcome } from "@underpin/email"
import type { QueuedEmail, QueuedEmailContent } from "@underpin/email/pg-boss"
import type {
  NotificationChannel,
  NotificationChannels,
  NotificationContentBuilders,
  NotificationLinks,
  Notifications,
  NotificationType,
} from "./notifications.js"
import type { UnsubscribeTarget } from "./unsubscribe.js"

// What a queued notification's email builder receives: the rendered message and the job.
export interface QueuedNotificationProps<Context> {
  content: QueuedEmailContent
  email: QueuedEmail<Context>
}

// Channels with an `email` channel that takes the queue's rendered message, such as
// `createEmailChannel(emailDelivery)`.
export interface EmailQueueChannels extends NotificationChannels {
  email: NotificationChannel<QueuedEmailContent>
}

export interface EmailQueueNotificationsOptions<CategoryId extends string, Context> {
  // The category of each template a reader can turn off, by its `emailType`. The queue sends
  // every other template through its own `delivery`.
  templates: Readonly<Record<string, CategoryId>>
  // Changes the rendered message for the links, such as to add a footer with
  // `links.unsubscribeUrl`. Defaults to the message as it is.
  content?: (
    content: QueuedEmailContent,
    links: NotificationLinks,
    email: QueuedEmail<Context>,
  ) => QueuedEmailContent
  // The preferences page for one job's links, in place of `unsubscribe.preferencesUrl`. Returns
  // `undefined` for no link. Annotate `email` to type its `context`.
  preferencesUrl?: (email: QueuedEmail<Context>, target: UnsubscribeTarget) => string | undefined
}

export interface EmailQueueNotifications<
  Channels extends EmailQueueChannels,
  CategoryId extends string,
  Context,
> {
  // The `send` hook of `createEmailQueue`. Sends a job of a listed template through `notify`,
  // and returns `undefined` for any other, so the queue sends it through its `delivery`.
  send(
    email: QueuedEmail<Context>,
    content: QueuedEmailContent,
  ): Promise<EmailSendOutcome> | undefined
  // The notification type of each listed template, by its `emailType`.
  types: ReadonlyMap<
    string,
    NotificationType<QueuedNotificationProps<Context>, Channels, CategoryId>
  >
}

// Failed, not thrown: no retry adds a reader the job never named.
const MISSING_USER: EmailSendOutcome = { status: "failed", error: { code: "missing-user-id" } }

// Routes the `@underpin/email/pg-boss` queue's jobs through `notify`: a job of a listed template
// gets the reader's preference, the one-click headers and the links, and keeps its dedupe key.
export function createEmailQueueNotifications<
  Channels extends EmailQueueChannels,
  CategoryId extends string,
  Context = unknown,
>(
  notifications: Pick<Notifications<Channels, CategoryId>, "define" | "notify">,
  {
    templates,
    content: buildContent = content => content,
    preferencesUrl,
  }: EmailQueueNotificationsOptions<NoInfer<CategoryId>, Context>,
): EmailQueueNotifications<Channels, CategoryId, Context> {
  type Props = QueuedNotificationProps<Context>

  function buildEmail({ content, email }: Props, links: NotificationLinks): QueuedEmailContent {
    return buildContent(content, links, email)
  }

  // The `email` channel takes the queue's rendered message, which `EmailQueueChannels` checks.
  const channels = { email: buildEmail } as NotificationContentBuilders<Props, Channels>

  const types = new Map(
    Object.entries(templates).map(([id, category]) => [
      id,
      notifications.define<Props>({ id, category, channels }),
    ]),
  )

  function send(
    email: QueuedEmail<Context>,
    content: QueuedEmailContent,
  ): Promise<EmailSendOutcome> | undefined {
    const type = types.get(email.type)

    if (!type) {
      return
    }

    if (!email.userId) {
      return Promise.resolve(MISSING_USER)
    }

    const to = typeof email.to === "string" ? { email: email.to } : email.to
    const input = {
      recipient: { ...to, userId: email.userId },
      props: { content, email },
      dedupeKey: email.dedupeKey,
      ...(preferencesUrl && {
        preferencesUrl: (target: UnsubscribeTarget) => preferencesUrl(email, target),
      }),
    }

    return notifications
      .notify(type, input)
      .then(result => result.email ?? { status: "failed", error: { code: "channel-missing" } })
  }

  return { send, types }
}
