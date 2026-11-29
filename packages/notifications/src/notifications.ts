import {
  assertSecret,
  assertUnsubscribeUrl,
  createUnsubscribeToken,
  type UnsubscribeTarget,
  verifyUnsubscribeToken,
  withToken,
} from "./unsubscribe.js"

export interface NotificationCategory<Id extends string = string> {
  id: Id
  label: string
  description: string
  // Whether a user without a preference row gets this category.
  defaultEnabled: boolean
  // Whether a user may turn the category off. Unsubscribable emails carry one-click headers.
  unsubscribable: boolean
}

export interface NotificationRecipient {
  userId: string
  email: string
  name?: string
}

export interface NotificationLinks {
  // The one-click endpoint with a signed token. Set only in an unsubscribable category.
  unsubscribeUrl?: string
  // The app's preferences page, for a footer link. Carries a token in an unsubscribable category.
  preferencesUrl?: string
}

export type NotificationStatus = "sent" | "skipped" | "duplicate" | "failed" | "retry"

export interface NotificationOutcome {
  status: NotificationStatus
  error?: { code: string }
  // What a channel threw, when it threw instead of resolving. The outcome is then `retry`.
  cause?: unknown
}

export interface NotificationMessage<Content> {
  type: string
  category: string
  // The caller's key with the channel in front, such as `email:no-traffic-site_1`, so each
  // channel's record is its own.
  dedupeKey: string
  recipient: NotificationRecipient
  content: Content
  links: NotificationLinks
}

export interface NotificationSkip {
  type: string
  category: string
  // The caller's key with the channel in front, as in `NotificationMessage`.
  dedupeKey: string
  recipient: NotificationRecipient
  reason: string
}

// One way to reach a user. `createEmailChannel` is the email one.
export interface NotificationChannel<Content> {
  deliver(message: NotificationMessage<Content>): Promise<NotificationOutcome>
  // Records a notification that was not delivered, with the reason.
  skip(skip: NotificationSkip): Promise<NotificationOutcome>
}

export type NotificationChannels = Record<string, NotificationChannel<never>>

export type ChannelContent<Channel> =
  Channel extends NotificationChannel<infer Content> ? Content : never

export type NotificationContentBuilders<Props, Channels extends NotificationChannels> = {
  [Id in keyof Channels]?: (props: Props, links: NotificationLinks) => ChannelContent<Channels[Id]>
}

export interface NotificationType<
  Props,
  Channels extends NotificationChannels,
  CategoryId extends string,
> {
  id: string
  category: CategoryId
  // The channels this type supports, each with the content it sends.
  channels: NotificationContentBuilders<Props, Channels>
}

export interface NotificationPreference {
  category: string
  channel: string
  // Empty for the preference that covers every scope.
  scope: string
  enabled: boolean
}

// The app implements this over its own table. The README has a Prisma version.
export interface NotificationPreferenceStore {
  list(userId: string): Promise<NotificationPreference[]>
  // Inserts or updates the row for the user, category, channel and scope.
  set(userId: string, preference: NotificationPreference): Promise<void>
}

export interface UnsubscribeOptions {
  // At least 32 characters. Changing it invalidates every link already sent.
  secret: string
  // The one-click endpoint, served by `handleUnsubscribe`. HTTPS, except on a local host.
  url: string
  // The app's preferences page. A token in its query string names the category to show.
  preferencesUrl?: string
}

export interface NotificationsOptions<
  Channels extends NotificationChannels,
  Categories extends readonly NotificationCategory[],
> {
  categories: Categories
  channels: Channels
  preferences: NotificationPreferenceStore
  unsubscribe: UnsubscribeOptions
}

export interface NotifyInput<Props> {
  recipient: NotificationRecipient
  props: Props
  // Names this one notification, such as `no-traffic-${site.id}-2026-11-29`.
  dedupeKey: string
  // Narrows the preference to one scope, such as a site ID.
  scope?: string
}

export type NotifyResult<Channels extends NotificationChannels> = {
  [Id in keyof Channels]?: NotificationOutcome
}

export interface ResolvedPreference<CategoryId extends string> {
  category: NotificationCategory<CategoryId>
  channel: string
  enabled: boolean
  // Whether no row exists, so the category default applies.
  isDefault: boolean
}

export interface PreferenceInput<CategoryId extends string> {
  category: CategoryId
  channel: string
  enabled: boolean
  scope?: string
}

export type UnsubscribeResult =
  | { status: "unsubscribed"; target: UnsubscribeTarget }
  | { status: "invalid" }

export interface Notifications<Channels extends NotificationChannels, CategoryId extends string> {
  // Declares a notification type. Annotate the builder's `props` to type `notify`.
  define<Props>(
    type: NotificationType<Props, Channels, CategoryId>,
  ): NotificationType<Props, Channels, CategoryId>
  // Sends the notification on every channel its type supports, unless the user turned it off.
  notify<Props>(
    type: NotificationType<Props, Channels, CategoryId>,
    input: NotifyInput<Props>,
  ): Promise<NotifyResult<Channels>>
  // Every category on every channel, with the user's setting or the default, for a settings page.
  getPreferences(
    userId: string,
    options?: { scope?: string },
  ): Promise<ResolvedPreference<CategoryId>[]>
  // Throws when the category is unknown, or when it cannot be turned off.
  setPreference(userId: string, preference: PreferenceInput<CategoryId>): Promise<void>
  // Disables the one category, channel and scope the token names.
  unsubscribe(token: string): Promise<UnsubscribeResult>
  // Answers the one-click POST. A GET redirects to the preferences page when one is set, and
  // otherwise shows a form that confirms with a POST.
  handleUnsubscribe(request: Request): Promise<Response>
  // Returns what a token names, such as for the preferences page, or `undefined`.
  verifyToken(token: string): UnsubscribeTarget | undefined
}

const DISABLED_REASON = "preference-disabled"

function findPreference(
  preferences: NotificationPreference[],
  category: string,
  channel: string,
  scope: string,
): NotificationPreference | undefined {
  return preferences.find(
    preference =>
      preference.category === category &&
      preference.channel === channel &&
      preference.scope === scope,
  )
}

// A scoped row wins over the row for every scope, which wins over the category default.
// A category that cannot be turned off is always on.
function resolvePreference(
  preferences: NotificationPreference[],
  category: NotificationCategory,
  channel: string,
  scope: string,
): { enabled: boolean; isDefault: boolean } {
  if (!category.unsubscribable) {
    return { enabled: true, isDefault: true }
  }

  const preference =
    (scope ? findPreference(preferences, category.id, channel, scope) : undefined) ??
    findPreference(preferences, category.id, channel, "")

  if (!preference) {
    return { enabled: category.defaultEnabled, isDefault: true }
  }

  return { enabled: preference.enabled, isDefault: false }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`)
}

function getPage(body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Unsubscribe</title></head><body style="font-family: system-ui, sans-serif; max-width: 32rem; margin: 4rem auto; padding: 0 1rem; line-height: 1.5">${body}</body></html>`
}

function getMessagePage(message: string): string {
  return getPage(`<p>${escapeHtml(message)}</p>`)
}

// The form posts back to the same URL, which holds the token, so the POST does the unsubscribe.
function getConfirmationPage(label: string, action: string): string {
  return getPage(
    `<p>Stop receiving ${escapeHtml(label)} emails?</p><form method="post" action="${escapeHtml(action)}"><button type="submit">Unsubscribe</button></form>`,
  )
}

function getHtmlResponse(html: string, status: number): Response {
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } })
}

function getInvalidLinkResponse(): Response {
  return getHtmlResponse(getMessagePage("This unsubscribe link is not valid."), 400)
}

export function createNotifications<
  Channels extends NotificationChannels,
  const Categories extends readonly NotificationCategory[],
>({
  categories,
  channels,
  preferences,
  unsubscribe: { secret, url, preferencesUrl },
}: NotificationsOptions<Channels, Categories>): Notifications<Channels, Categories[number]["id"]> {
  type CategoryId = Categories[number]["id"]

  assertSecret(secret)
  assertUnsubscribeUrl(url)

  function findCategory(id: string): NotificationCategory | undefined {
    return categories.find(category => category.id === id)
  }

  function getCategory(id: string): NotificationCategory {
    const category = findCategory(id)

    if (!category) {
      throw new Error(`Unknown notification category "${id}".`)
    }

    return category
  }

  function getChannel(id: string): NotificationChannel<unknown> {
    const channel = channels[id]

    if (!channel) {
      throw new Error(`Unknown notification channel "${id}".`)
    }

    // A channel only ever receives the content its own builder produced.
    return channel as NotificationChannel<unknown>
  }

  function getLinks(category: NotificationCategory, target: UnsubscribeTarget): NotificationLinks {
    if (!category.unsubscribable) {
      return preferencesUrl ? { preferencesUrl } : {}
    }

    const token = createUnsubscribeToken(secret, target)

    return {
      unsubscribeUrl: withToken(url, token),
      ...(preferencesUrl && { preferencesUrl: withToken(preferencesUrl, token) }),
    }
  }

  function define<Props>(
    type: NotificationType<Props, Channels, CategoryId>,
  ): NotificationType<Props, Channels, CategoryId> {
    getCategory(type.category)
    Object.keys(type.channels).forEach(getChannel)

    return type
  }

  async function notify<Props>(
    type: NotificationType<Props, Channels, CategoryId>,
    { recipient, props, dedupeKey, scope = "" }: NotifyInput<Props>,
  ): Promise<NotifyResult<Channels>> {
    const category = getCategory(type.category)
    const rows = category.unsubscribable ? await preferences.list(recipient.userId) : []
    const builders: [string, unknown][] = Object.entries(type.channels)

    // Each channel settles on its own, so one that throws never hides the others' outcomes.
    const settled = await Promise.allSettled(
      builders.map(async ([channelId, build]) => {
        const channel = getChannel(channelId)
        const { enabled } = resolvePreference(rows, category, channelId, scope)
        const base = {
          type: type.id,
          category: category.id,
          dedupeKey: `${channelId}:${dedupeKey}`,
          recipient,
        }

        if (!enabled) {
          return await channel.skip({ ...base, reason: DISABLED_REASON })
        }

        const links = getLinks(category, {
          userId: recipient.userId,
          category: category.id,
          channel: channelId,
          scope,
        })
        const content = (build as (props: Props, links: NotificationLinks) => unknown)(props, links)

        return await channel.deliver({ ...base, content, links })
      }),
    )

    const outcomes = settled.map((result, index): [string, NotificationOutcome] => [
      builders[index]?.[0] ?? "",
      result.status === "fulfilled"
        ? result.value
        : { status: "retry", error: { code: "channel-error" }, cause: result.reason },
    ])

    return Object.fromEntries(outcomes) as NotifyResult<Channels>
  }

  async function getPreferences(
    userId: string,
    { scope = "" }: { scope?: string } = {},
  ): Promise<ResolvedPreference<CategoryId>[]> {
    const rows = await preferences.list(userId)

    return categories.flatMap(category =>
      Object.keys(channels).map(channel => ({
        category,
        channel,
        ...resolvePreference(rows, category, channel, scope),
      })),
    )
  }

  async function setPreference(
    userId: string,
    { category: categoryId, channel, enabled, scope = "" }: PreferenceInput<CategoryId>,
  ): Promise<void> {
    const category = getCategory(categoryId)
    getChannel(channel)

    if (!enabled && !category.unsubscribable) {
      throw new Error(`The "${categoryId}" notifications cannot be turned off.`)
    }

    await preferences.set(userId, { category: categoryId, channel, scope, enabled })
  }

  function verifyToken(token: string): UnsubscribeTarget | undefined {
    const target = verifyUnsubscribeToken(secret, token)
    const category = target && findCategory(target.category)

    if (!target || !category?.unsubscribable || !channels[target.channel]) {
      return
    }

    return target
  }

  async function unsubscribe(token: string): Promise<UnsubscribeResult> {
    const target = verifyToken(token)

    if (!target) {
      return { status: "invalid" }
    }

    const { userId, ...preference } = target
    await preferences.set(userId, { ...preference, enabled: false })

    return { status: "unsubscribed", target }
  }

  async function handleUnsubscribe(request: Request): Promise<Response> {
    const token = new URL(request.url).searchParams.get("token") ?? ""

    // RFC 8058 forbids unsubscribing on GET, since link scanners follow links. A reader whose
    // mail client opens the link in a browser gets the preferences page or a confirmation form.
    if (request.method === "GET" || request.method === "HEAD") {
      if (preferencesUrl) {
        return Response.redirect(withToken(preferencesUrl, token), 303)
      }

      const target = verifyToken(token)
      const category = target && getCategory(target.category)

      return category
        ? getHtmlResponse(getConfirmationPage(category.label, request.url), 200)
        : getInvalidLinkResponse()
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed.", {
        status: 405,
        headers: { Allow: "GET, HEAD, POST" },
      })
    }

    const result = await unsubscribe(token)

    if (result.status === "invalid") {
      return getInvalidLinkResponse()
    }

    return getHtmlResponse(getMessagePage("You are unsubscribed."), 200)
  }

  return {
    define,
    notify,
    getPreferences,
    setPreference,
    unsubscribe,
    handleUnsubscribe,
    verifyToken,
  }
}
