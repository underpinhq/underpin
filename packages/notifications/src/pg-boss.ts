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

export interface QueuedNotificationProps<Context> {
  content: QueuedEmailContent
  email: QueuedEmail<Context>
}

export interface EmailQueueChannels extends NotificationChannels {
  email: NotificationChannel<QueuedEmailContent>
}

export interface EmailQueueNotificationsOptions<CategoryId extends string, Context> {
  // Map each `emailType` to its notification category.
  templates: Readonly<Record<string, CategoryId>>
  // Use the links to add a footer. The default leaves the rendered message unchanged.
  content?: (
    content: QueuedEmailContent,
    links: NotificationLinks,
    email: QueuedEmail<Context>,
  ) => QueuedEmailContent
  // Override the footer link per job. Return `undefined` to omit it.
  // Annotate `email` to type its `context`.
  preferencesUrl?: (email: QueuedEmail<Context>, target: UnsubscribeTarget) => string | undefined
}

export interface EmailQueueNotifications<
  Channels extends EmailQueueChannels,
  CategoryId extends string,
  Context,
> {
  // Pass to `createEmailQueue`. For unlisted templates, `undefined` lets the queue send directly.
  send(
    email: QueuedEmail<Context>,
    content: QueuedEmailContent,
  ): Promise<EmailSendOutcome> | undefined
  // Keyed by `emailType`.
  types: ReadonlyMap<
    string,
    NotificationType<QueuedNotificationProps<Context>, Channels, CategoryId>
  >
}

// Retrying cannot supply a missing user ID.
const MISSING_USER: EmailSendOutcome = { status: "failed", error: { code: "missing-user-id" } }

// Route listed templates through `notify` with the job's dedupe key.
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

  // `EmailQueueChannels` guarantees the email builder can return `QueuedEmailContent`.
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
