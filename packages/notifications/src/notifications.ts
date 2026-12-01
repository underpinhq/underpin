import {
  assertPageOptions,
  renderUnsubscribePage,
  type UnsubscribePage,
  type UnsubscribePageOptions,
} from "./page.js"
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

// The status of a channel's own record, such as an email delivery row.
export type NotificationDeliveryStatus = "pending" | "sending" | "sent" | "failed" | "skipped"

export interface NotificationOutcome {
  status: NotificationStatus
  error?: { code: string }
  // The channel's record when it has one. The email channel passes the delivery row through, so
  // the outcome fits `EmailSendOutcome` from `@underpin/email` as is.
  delivery?: { status: NotificationDeliveryStatus }
  // What a channel threw, when it threw instead of resolving. The outcome is then `retry`.
  cause?: unknown
}

// A preferences page URL, or a function that builds one for the target and returns `undefined`
// for no link.
export type PreferencesUrl = string | ((target: UnsubscribeTarget) => string | undefined)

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

// The app implements this over its own table, or uses the Prisma one from
// `@underpin/notifications/prisma`.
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
  // The branding and wording of the page a reader sees after opening the link in a browser.
  page?: UnsubscribePageOptions
}

export interface NotificationsOptions<
  Channels extends NotificationChannels,
  Categories extends readonly NotificationCategory[],
> {
  categories: Categories
  channels: Channels
  preferences: NotificationPreferenceStore
  unsubscribe: UnsubscribeOptions
  // Whether the channel cannot reach the recipient, such as an email address that bounced. Such a
  // recipient is skipped in every category, with the reason `undeliverable`.
  isUndeliverable?: (
    recipient: NotificationRecipient,
    channel: string,
  ) => boolean | Promise<boolean>
}

export interface NotifyInput<Props> {
  recipient: NotificationRecipient
  props: Props
  // Names this one notification, such as `no-traffic-${site.id}-2026-11-29`.
  dedupeKey: string
  // Narrows the preference to one scope, such as a site ID.
  scope?: string
  // The preferences page for this notification's links, in place of `unsubscribe.preferencesUrl`,
  // such as a page per workspace. Unlike the shared one, it never gets the unsubscribe token. A
  // path resolves against `unsubscribe.url`. `handleUnsubscribe` still redirects to the shared one.
  preferencesUrl?: PreferencesUrl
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

export interface UnsubscribeAllOptions<Channels extends NotificationChannels> {
  // Defaults to every channel.
  channels?: readonly (keyof Channels & string)[]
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
  // Turns off every unsubscribable category on the channels, in every scope the user has a row
  // for, such as after a spam complaint.
  unsubscribeAll(userId: string, options?: UnsubscribeAllOptions<Channels>): Promise<void>
  // Disables the one category, channel and scope the token names.
  unsubscribe(token: string): Promise<UnsubscribeResult>
  // Answers the one-click POST. A GET redirects to the preferences page when one is set, and
  // otherwise shows a form that confirms with a POST.
  handleUnsubscribe(request: Request): Promise<Response>
  // Returns what a token names, such as for the preferences page, or `undefined`.
  verifyToken(token: string): UnsubscribeTarget | undefined
}

const DISABLED_REASON = "preference-disabled"

const UNDELIVERABLE_REASON = "undeliverable"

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

function getPageResponse(
  page: UnsubscribePage,
  options: UnsubscribePageOptions | undefined,
  status: number,
): Response {
  return new Response(renderUnsubscribePage(page, options), {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  })
}

export function createNotifications<
  Channels extends NotificationChannels,
  const Categories extends readonly NotificationCategory[],
>({
  categories,
  channels,
  preferences,
  unsubscribe: { secret, url, preferencesUrl, page },
  isUndeliverable,
}: NotificationsOptions<Channels, Categories>): Notifications<Channels, Categories[number]["id"]> {
  type CategoryId = Categories[number]["id"]

  assertSecret(secret)
  assertUnsubscribeUrl(url)
  assertPageOptions(page ?? {})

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

  let hasWarnedOfPageUrl = false

  // Resolves a path against the unsubscribe URL. A URL that does not parse drops the link, since
  // throwing would retry the notification until its retries run out.
  function resolvePageUrl(pageUrl: string): string | undefined {
    try {
      return new URL(pageUrl, url).toString()
    } catch {
      if (!hasWarnedOfPageUrl) {
        hasWarnedOfPageUrl = true
        console.warn("A notification preferencesUrl is not a valid URL, so its link is left out.")
      }
    }
  }

  // A call's own preferences page never carries the token, which names the reader and never
  // expires. Only the unsubscribe link and the shared page carry it.
  function getCallPageUrl(
    callPreferencesUrl: PreferencesUrl,
    target: UnsubscribeTarget,
  ): string | undefined {
    const pageUrl =
      typeof callPreferencesUrl === "function" ? callPreferencesUrl(target) : callPreferencesUrl

    return pageUrl ? resolvePageUrl(pageUrl) : undefined
  }

  function getSharedPageUrl(token: string | undefined): string | undefined {
    if (!preferencesUrl || !token) {
      return preferencesUrl
    }

    return withToken(preferencesUrl, token)
  }

  function getLinks(
    category: NotificationCategory,
    target: UnsubscribeTarget,
    callPreferencesUrl: PreferencesUrl | undefined,
  ): NotificationLinks {
    const token = category.unsubscribable ? createUnsubscribeToken(secret, target) : undefined
    const pageUrl = callPreferencesUrl
      ? getCallPageUrl(callPreferencesUrl, target)
      : getSharedPageUrl(token)

    return {
      ...(token && { unsubscribeUrl: withToken(url, token) }),
      ...(pageUrl && { preferencesUrl: pageUrl }),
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
    {
      recipient,
      props,
      dedupeKey,
      scope = "",
      preferencesUrl: callPreferencesUrl,
    }: NotifyInput<Props>,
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

        if (await isUndeliverable?.(recipient, channelId)) {
          return await channel.skip({ ...base, reason: UNDELIVERABLE_REASON })
        }

        if (!enabled) {
          return await channel.skip({ ...base, reason: DISABLED_REASON })
        }

        const target = {
          userId: recipient.userId,
          category: category.id,
          channel: channelId,
          scope,
        }
        const links = getLinks(category, target, callPreferencesUrl)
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

  async function unsubscribeAll(
    userId: string,
    { channels: channelIds = Object.keys(channels) }: UnsubscribeAllOptions<Channels> = {},
  ): Promise<void> {
    channelIds.forEach(getChannel)

    const rows = await preferences.list(userId)
    const scopes = new Set(["", ...rows.map(row => row.scope)])
    const optional = categories.filter(category => category.unsubscribable)

    // A scoped row wins over the row for every scope, so each scope the user set gets its own.
    for (const category of optional) {
      for (const channel of channelIds) {
        for (const scope of scopes) {
          await preferences.set(userId, { category: category.id, channel, scope, enabled: false })
        }
      }
    }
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

      if (!target) {
        return getPageResponse({ kind: "invalid" }, page, 400)
      }

      // The form posts to the configured URL, never the request's own: behind a proxy the
      // request URL can be an internal HTTP address that the public origin redirects.
      const confirm = {
        kind: "confirm" as const,
        label: getCategory(target.category).label,
        actionUrl: withToken(url, token),
      }

      return getPageResponse(confirm, page, 200)
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed.", {
        status: 405,
        headers: { Allow: "GET, HEAD, POST" },
      })
    }

    const result = await unsubscribe(token)

    if (result.status === "invalid") {
      return getPageResponse({ kind: "invalid" }, page, 400)
    }

    const unsubscribed = {
      kind: "unsubscribed" as const,
      label: getCategory(result.target.category).label,
      ...(preferencesUrl && { preferencesUrl: withToken(preferencesUrl, token) }),
    }

    return getPageResponse(unsubscribed, page, 200)
  }

  return {
    define,
    notify,
    getPreferences,
    setPreference,
    unsubscribeAll,
    unsubscribe,
    handleUnsubscribe,
    verifyToken,
  }
}
