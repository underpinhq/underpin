import { beforeEach, describe, expect, it, spyOn } from "bun:test"
import {
  createEmailDelivery,
  type EmailDeliveryRecord,
  type EmailDeliveryStore,
  type MailerMessage,
  type MailerSendResult,
} from "@underpin/email"
import {
  createEmailChannel,
  createNotifications,
  type EmailChannelOptions,
  createUnsubscribeToken,
  type NotificationChannel,
  type NotificationChannels,
  type NotificationsOptions,
  type NotificationPreference,
  type NotificationPreferenceStore,
  type UnsubscribeOptions,
  type UnsubscribePageOptions,
  type UnsubscribeTarget,
} from "~/index"

interface NoTrafficProps {
  domain: string
}

const secret = "test-secret-with-at-least-32-characters"

const recipient = { userId: "user_1", email: "lukasz@example.net", name: "Łukasz" }

const categories = [
  {
    id: "site-reports",
    label: "Site reports",
    description: "Weekly traffic summaries and alerts about your sites.",
    defaultEnabled: true,
    unsubscribable: true,
  },
  {
    id: "product-updates",
    label: "Product updates",
    description: "New features, at most once a month.",
    defaultEnabled: false,
    unsubscribable: true,
  },
  {
    id: "billing",
    label: "Billing",
    description: "Receipts and failed payments.",
    defaultEnabled: true,
    unsubscribable: false,
  },
] as const

function createMemoryDeliveryStore(rows: EmailDeliveryRecord[]): EmailDeliveryStore {
  return {
    async create(data) {
      if (rows.some(row => row.dedupeKey === data.dedupeKey)) {
        return
      }

      const row: EmailDeliveryRecord = {
        ...data,
        id: `delivery_${rows.length + 1}`,
        providerMessageId: null,
        attempts: 0,
        error: null,
        sentAt: null,
      }
      rows.push(row)

      return { ...row }
    },

    async find(dedupeKey) {
      const row = rows.find(row => row.dedupeKey === dedupeKey)

      return row && { ...row }
    },

    async update(id, expected, data) {
      const row = rows.find(row => row.id === id)

      if (!row || row.status !== expected.status || row.attempts !== expected.attempts) {
        return false
      }

      Object.assign(row, data)

      return true
    },

    async prune() {
      return 0
    },
  }
}

function createMemoryPreferenceStore(rows: Map<string, NotificationPreference[]>) {
  const store: NotificationPreferenceStore = {
    async list(userId) {
      return [...(rows.get(userId) ?? [])]
    },

    async set(userId, preference) {
      const existing = (rows.get(userId) ?? []).filter(
        row =>
          row.category !== preference.category ||
          row.channel !== preference.channel ||
          row.scope !== preference.scope,
      )
      rows.set(userId, [...existing, preference])
    },
  }

  return store
}

describe("createNotifications", () => {
  let sent: MailerMessage[]
  let results: MailerSendResult[]
  let deliveries: EmailDeliveryRecord[]
  let preferenceRows: Map<string, NotificationPreference[]>

  const mailer = {
    async trySend(message: MailerMessage): Promise<MailerSendResult> {
      sent.push(message)
      return results.shift() ?? { status: "accepted", messageId: "ses-message-id" }
    },
  }

  function createTestNotifications(
    preferencesUrl?: string,
    page?: UnsubscribePageOptions,
    isUndeliverable?: NotificationsOptions<
      NotificationChannels,
      typeof categories
    >["isUndeliverable"],
    channelOptions?: EmailChannelOptions,
  ) {
    const delivery = createEmailDelivery({ mailer, store: createMemoryDeliveryStore(deliveries) })

    return createNotifications({
      categories,
      channels: { email: createEmailChannel(delivery, channelOptions) },
      preferences: createMemoryPreferenceStore(preferenceRows),
      unsubscribe: {
        secret,
        url: "https://app.example.com/api/unsubscribe",
        preferencesUrl,
        page,
      },
      isUndeliverable,
    })
  }

  function defineNoTraffic(notifications: ReturnType<typeof createTestNotifications>) {
    return notifications.define({
      id: "no-traffic",
      category: "site-reports",
      channels: {
        email: (props: NoTrafficProps, links) => ({
          subject: `No visits on ${props.domain} yet`,
          text: `Check the tracking script on ${props.domain}. Manage emails: ${links.preferencesUrl}`,
        }),
      },
    })
  }

  function defineReceipt(notifications: ReturnType<typeof createTestNotifications>) {
    return notifications.define({
      id: "receipt",
      category: "billing",
      channels: {
        email: (props: { amount: string }) => ({
          subject: "Your receipt",
          text: `You paid ${props.amount}.`,
        }),
      },
    })
  }

  const input = {
    recipient,
    props: { domain: "example.com" },
    dedupeKey: "no-traffic-site_1-lukasz@example.net",
    scope: "site_1",
  }

  beforeEach(() => {
    sent = []
    results = []
    deliveries = []
    preferenceRows = new Map()
  })

  describe("notify", () => {
    describe("happy paths", () => {
      it("sends an email when no preference row exists and the default is on", async () => {
        const notifications = createTestNotifications()

        const result = await notifications.notify(defineNoTraffic(notifications), input)

        expect(result).toEqual({ email: expect.objectContaining({ status: "sent" }) })
        expect(sent).toHaveLength(1)
        expect(sent[0]).toMatchObject({
          to: { email: "lukasz@example.net", name: "Łukasz" },
          subject: "No visits on example.com yet",
        })
        expect(deliveries[0]).toMatchObject({
          type: "no-traffic",
          dedupeKey: "email:no-traffic-site_1-lukasz@example.net",
          status: "sent",
        })
      })

      it("adds the RFC 8058 headers and the preferences link with one token", async () => {
        const notifications = createTestNotifications("https://app.example.com/settings/emails")

        await notifications.notify(defineNoTraffic(notifications), input)

        const token = createUnsubscribeToken(secret, {
          userId: "user_1",
          category: "site-reports",
          channel: "email",
          scope: "site_1",
        })
        expect(sent[0]?.headers).toEqual({
          "List-Unsubscribe": `<https://app.example.com/api/unsubscribe?token=${token}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        })
        expect(sent[0]?.text).toEndWith(
          `Manage emails: https://app.example.com/settings/emails?token=${token}`,
        )
      })

      it("adds no RFC 8058 headers to an email with a Chute topic, since Chute adds its own", async () => {
        const notifications = createTestNotifications()
        const type = notifications.define({
          id: "no-traffic",
          category: "site-reports",
          channels: {
            email: (props: NoTrafficProps) => ({
              subject: `No visits on ${props.domain} yet`,
              text: "Check the tracking script.",
              topic: "site-reports",
            }),
          },
        })

        await notifications.notify(type, input)

        expect(sent[0]).toMatchObject({ topic: "site-reports", headers: {} })
      })

      it("names an unsubscribable category's email with its topic when topics are on", async () => {
        const notifications = createTestNotifications(undefined, undefined, undefined, {
          topics: true,
        })

        await notifications.notify(defineNoTraffic(notifications), input)

        expect(sent[0]).toMatchObject({ topic: "site-reports", headers: {} })
      })

      it("keeps the content's own topic when topics are on", async () => {
        const notifications = createTestNotifications(undefined, undefined, undefined, {
          topics: true,
        })
        const type = notifications.define({
          id: "no-traffic",
          category: "site-reports",
          channels: {
            email: () => ({ subject: "No visits", text: "No visits.", topic: "reports" }),
          },
        })

        await notifications.notify(type, input)

        expect(sent[0]?.topic).toBe("reports")
      })

      it("sends a category that cannot be turned off without a topic when topics are on", async () => {
        const notifications = createTestNotifications(undefined, undefined, undefined, {
          topics: true,
        })

        await notifications.notify(defineReceipt(notifications), {
          ...input,
          props: { amount: "$9" },
        })

        expect(sent[0]?.topic).toBeUndefined()
        expect(sent[0]?.headers).toEqual({})
      })

      it.each([
        [
          "https://app.example.com/ws_1/settings/notifications",
          "https://app.example.com/ws_1/settings/notifications",
        ],
        ["/ws_1/settings/notifications", "https://app.example.com/ws_1/settings/notifications"],
        [
          ({ scope, channel }: UnsubscribeTarget) => `https://app.example.com/${scope}/${channel}`,
          "https://app.example.com/site_1/email",
        ],
        [() => undefined, "undefined"],
      ] as const)(
        "links this call's preferencesUrl in place of the shared one, without the token: %#",
        async (preferencesUrl, expected) => {
          const notifications = createTestNotifications("https://app.example.com/settings/emails")

          await notifications.notify(defineNoTraffic(notifications), { ...input, preferencesUrl })

          expect(sent[0]?.text).toEndWith(`Manage emails: ${expected}`)
          expect(sent[0]?.headers?.["List-Unsubscribe"]).toContain("?token=")
        },
      )

      it("leaves out a preferencesUrl that does not parse, warns once and still sends", async () => {
        const warn = spyOn(console, "warn").mockImplementation(() => {})
        const notifications = createTestNotifications()
        const type = defineNoTraffic(notifications)

        const first = await notifications.notify(type, { ...input, preferencesUrl: "https://" })
        await notifications.notify(type, {
          ...input,
          dedupeKey: "no-traffic-site_2",
          preferencesUrl: "https://",
        })
        const warnings = warn.mock.calls.length
        warn.mockRestore()

        expect(first.email?.status).toBe("sent")
        expect(sent[0]?.text).toEndWith("Manage emails: undefined")
        expect(warnings).toBe(1)
      })

      it("sends a category that cannot be turned off without unsubscribe headers or a token", async () => {
        const notifications = createTestNotifications()
        const links: unknown[] = []
        const receipt = notifications.define({
          id: "receipt",
          category: "billing",
          channels: {
            email: (_props: object, typeLinks) => {
              links.push(typeLinks)
              return { subject: "Your receipt", text: "Paid." }
            },
          },
        })
        await notifications.unsubscribeAll("user_1")

        await notifications.notify(receipt, {
          recipient,
          props: {},
          dedupeKey: "receipt-in_1",
          preferencesUrl: "https://app.example.com/settings/billing",
        })

        expect(sent).toHaveLength(1)
        expect(sent[0]?.headers).toEqual({})
        expect(links).toEqual([{ preferencesUrl: "https://app.example.com/settings/billing" }])
      })
    })

    describe("preferences", () => {
      it("records a skip with a reason when the user turned the category off", async () => {
        const notifications = createTestNotifications()
        await notifications.setPreference("user_1", {
          category: "site-reports",
          channel: "email",
          enabled: false,
        })

        const result = await notifications.notify(defineNoTraffic(notifications), input)

        expect(result).toEqual({ email: expect.objectContaining({ status: "skipped" }) })
        expect(sent).toHaveLength(0)
        expect(deliveries[0]).toMatchObject({
          dedupeKey: "email:no-traffic-site_1-lukasz@example.net",
          recipient: "lukasz@example.net",
          status: "skipped",
          reason: "preference-disabled",
        })
      })

      it("skips a category whose default is off when no row exists", async () => {
        const notifications = createTestNotifications()
        const update = notifications.define({
          id: "new-feature",
          category: "product-updates",
          channels: { email: () => ({ subject: "New in Reports", text: "Annotations." }) },
        })

        const result = await notifications.notify(update, { ...input, props: {} })

        expect(result.email?.status).toBe("skipped")
      })

      it("lets a scoped row override the row for every scope, which covers the others", async () => {
        const notifications = createTestNotifications()
        const noTraffic = defineNoTraffic(notifications)
        await notifications.setPreference("user_1", {
          category: "site-reports",
          channel: "email",
          enabled: false,
        })
        await notifications.setPreference("user_1", {
          category: "site-reports",
          channel: "email",
          enabled: true,
          scope: "site_1",
        })

        const scoped = await notifications.notify(noTraffic, input)
        const other = await notifications.notify(noTraffic, {
          ...input,
          dedupeKey: "no-traffic-site_2-lukasz@example.net",
          scope: "site_2",
        })

        expect([scoped.email?.status, other.email?.status]).toEqual(["sent", "skipped"])
      })
    })

    describe("edge cases", () => {
      it("resolves a repeated dedupe key as a duplicate", async () => {
        const notifications = createTestNotifications()
        const noTraffic = defineNoTraffic(notifications)

        await notifications.notify(noTraffic, input)
        const result = await notifications.notify(noTraffic, input)

        expect(result.email?.status).toBe("duplicate")
        expect(sent).toHaveLength(1)
      })

      it("resolves a channel that throws as retry and keeps the other outcomes", async () => {
        const failure = new Error("Database connection lost")
        const delivery = createEmailDelivery({
          mailer,
          store: createMemoryDeliveryStore(deliveries),
        })
        const notifications = createNotifications({
          categories,
          channels: {
            email: createEmailChannel(delivery),
            slack: {
              async deliver() {
                throw failure
              },
              async skip() {
                return { status: "skipped" as const }
              },
            } satisfies NotificationChannel<string>,
          },
          preferences: createMemoryPreferenceStore(preferenceRows),
          unsubscribe: { secret, url: "https://app.example.com/api/unsubscribe" },
        })
        const noTraffic = notifications.define({
          id: "no-traffic",
          category: "site-reports",
          channels: {
            email: (props: NoTrafficProps) => ({ subject: props.domain, text: props.domain }),
            slack: (props: NoTrafficProps) => `No visits on ${props.domain} yet`,
          },
        })

        const result = await notifications.notify(noTraffic, input)

        expect(result).toEqual({
          email: expect.objectContaining({ status: "sent" }),
          slack: { status: "retry", error: { code: "channel-error" }, cause: failure },
        })
      })

      it("passes a retryable failure through for the job to retry", async () => {
        results = [
          {
            status: "rejected",
            error: { code: "throttled", message: "Amazon SES throttled the send." },
          },
        ]
        const notifications = createTestNotifications()

        const result = await notifications.notify(defineNoTraffic(notifications), input)

        expect(result.email).toMatchObject({ status: "retry", error: { code: "throttled" } })
      })
    })
  })

  describe("undeliverable recipients", () => {
    it("skips an undeliverable recipient in every category with the reason undeliverable", async () => {
      const checks: unknown[] = []
      const notifications = createTestNotifications(undefined, undefined, (who, channel) => {
        checks.push([who.userId, channel])
        return true
      })

      const report = await notifications.notify(defineNoTraffic(notifications), input)
      const receipt = await notifications.notify(defineReceipt(notifications), {
        recipient,
        props: { amount: "$9" },
        dedupeKey: "receipt-invoice_1",
      })

      expect(report.email).toMatchObject({
        status: "skipped",
        delivery: { status: "skipped", reason: "undeliverable" },
      })
      expect(receipt.email?.status).toBe("skipped")
      expect(checks).toEqual([
        ["user_1", "email"],
        ["user_1", "email"],
      ])
      expect(sent).toEqual([])
    })

    it("resolves retry when the check throws", async () => {
      const failure = new Error("Database connection lost")
      const notifications = createTestNotifications(undefined, undefined, async () => {
        throw failure
      })

      const result = await notifications.notify(defineNoTraffic(notifications), input)

      expect(result.email).toEqual({
        status: "retry",
        error: { code: "channel-error" },
        cause: failure,
      })
      expect(sent).toEqual([])
    })
  })

  describe("unsubscribeAll", () => {
    it("turns off every unsubscribable category for every scope the user set", async () => {
      const notifications = createTestNotifications()
      await notifications.setPreference("user_1", {
        category: "site-reports",
        channel: "email",
        enabled: true,
        scope: "site_1",
      })

      await notifications.unsubscribeAll("user_1")
      const result = await notifications.notify(defineNoTraffic(notifications), input)

      const rows = (preferenceRows.get("user_1") ?? []).map(
        ({ category, scope, enabled }) => `${category}:${scope}:${enabled}`,
      )
      expect(rows.toSorted()).toEqual([
        "product-updates::false",
        "product-updates:site_1:false",
        "site-reports::false",
        "site-reports:site_1:false",
      ])
      expect(result.email?.status).toBe("skipped")
    })

    it("throws for an unknown channel", async () => {
      const notifications = createTestNotifications()

      // @ts-expect-error The channels list has no "sms".
      const unsubscribe = notifications.unsubscribeAll("user_1", { channels: ["sms"] })

      await expect(unsubscribe).rejects.toThrow('Unknown notification channel "sms".')
    })
  })

  describe("define", () => {
    it("types notify's props from the builder and the category from the list", async () => {
      const notifications = createTestNotifications()

      // @ts-expect-error The no-traffic builder takes a `domain`.
      await notifications.notify(defineNoTraffic(notifications), { ...input, props: { site: "" } })

      expect(() =>
        notifications.define({
          id: "digest",
          // @ts-expect-error The categories list has no "digests".
          category: "digests",
          channels: {},
        }),
      ).toThrow('Unknown notification category "digests".')
    })

    it("throws for an unknown channel", () => {
      const notifications = createTestNotifications()

      expect(() =>
        notifications.define({
          id: "digest",
          category: "site-reports",
          channels: { slack: () => "Weekly digest" } as never,
        }),
      ).toThrow('Unknown notification channel "slack".')
    })
  })

  describe("getPreferences", () => {
    it("resolves every category with the user's rows and the defaults", async () => {
      const notifications = createTestNotifications()
      await notifications.setPreference("user_1", {
        category: "product-updates",
        channel: "email",
        enabled: true,
      })

      const preferences = await notifications.getPreferences("user_1")

      expect(
        preferences.map(({ category, channel, enabled, isDefault }) => [
          category.id,
          channel,
          enabled,
          isDefault,
        ]),
      ).toEqual([
        ["site-reports", "email", true, true],
        ["product-updates", "email", true, false],
        ["billing", "email", true, true],
      ])
    })
  })

  describe("setPreference", () => {
    it("throws when turning off a category that cannot be turned off", async () => {
      const notifications = createTestNotifications()

      await expect(
        notifications.setPreference("user_1", {
          category: "billing",
          channel: "email",
          enabled: false,
        }),
      ).rejects.toThrow('The "billing" notifications cannot be turned off.')
    })
  })

  describe("unsubscribe", () => {
    const target = {
      userId: "user_1",
      category: "site-reports",
      channel: "email",
      scope: "site_1",
    }

    it("turns off the one category, channel and scope the token names", async () => {
      const notifications = createTestNotifications()

      const result = await notifications.unsubscribe(createUnsubscribeToken(secret, target))

      expect(result).toEqual({ status: "unsubscribed", target })
      expect(preferenceRows.get("user_1")).toEqual([
        { category: "site-reports", channel: "email", scope: "site_1", enabled: false },
      ])
    })

    it.each([
      ["a category that cannot be turned off", { ...target, category: "billing" }, ""],
      ["a tampered token", target, "x"],
    ])("rejects %s", async (_name, tokenTarget, suffix) => {
      const notifications = createTestNotifications()
      const token = `${createUnsubscribeToken(secret, tokenTarget)}${suffix}`

      expect(await notifications.unsubscribe(token)).toEqual({ status: "invalid" })
      expect(preferenceRows.size).toBe(0)
    })
  })

  describe("handleUnsubscribe", () => {
    const token = createUnsubscribeToken(secret, {
      userId: "user_1",
      category: "site-reports",
      channel: "email",
      scope: "",
    })
    const url = `https://app.example.com/api/unsubscribe?token=${token}`

    function post(target: string) {
      return new Request(target, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "List-Unsubscribe=One-Click",
      })
    }

    it("unsubscribes on the one-click POST and links the preferences page with the token", async () => {
      const response = await createTestNotifications(
        "https://app.example.com/settings/emails",
      ).handleUnsubscribe(post(url))
      const html = await response.text()

      expect(response.status).toBe(200)
      expect(html).toContain("You won&#39;t receive site reports emails anymore.")
      expect(html).toContain(`<a href="https://app.example.com/settings/emails?token=${token}">`)
      expect(preferenceRows.get("user_1")?.[0]?.enabled).toBe(false)
    })

    it.each([
      ["POST", post("https://app.example.com/api/unsubscribe?token=forged")],
      ["GET", new Request("https://app.example.com/api/unsubscribe?token=forged")],
    ])("answers 400 to a %s with an invalid token", async (_method, request) => {
      const response = await createTestNotifications().handleUnsubscribe(request)

      expect(response.status).toBe(400)
      expect(await response.text()).toContain("This link doesn&#39;t work")
    })

    it("redirects a GET to the preferences page without unsubscribing", async () => {
      const response = await createTestNotifications(
        "https://app.example.com/settings/emails",
      ).handleUnsubscribe(new Request(url))

      expect(response.status).toBe(303)
      expect(response.headers.get("Location")).toBe(
        `https://app.example.com/settings/emails?token=${token}`,
      )
      expect(preferenceRows.size).toBe(0)
    })

    it("shows a confirmation form on GET when no preferences page is set", async () => {
      const response = await createTestNotifications().handleUnsubscribe(new Request(url))
      const html = await response.text()

      expect(response.status).toBe(200)
      expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8")
      expect(html).toContain("Unsubscribe from site reports emails?")
      expect(html).toContain(`<form method="post" action="${url}">`)
      expect(preferenceRows.size).toBe(0)
    })

    it("handles a request that arrives on an internal address with the configured URL", async () => {
      const notifications = createTestNotifications()
      const internal = `http://api:3000/api/unsubscribe?token=${token}`

      const form = await (await notifications.handleUnsubscribe(new Request(internal))).text()
      const response = await notifications.handleUnsubscribe(post(internal))

      expect(form).toContain(`<form method="post" action="${url}">`)
      expect(response.status).toBe(200)
      expect(preferenceRows.get("user_1")?.[0]?.enabled).toBe(false)
    })

    it("brands the page with the product name, logo, accent color and wording", async () => {
      const response = await createTestNotifications(undefined, {
        productName: "Highseat",
        logoUrl: "https://cdn.example.com/logo.svg",
        accentColor: "#4f46e5",
        text: { confirmTitle: label => `Stop ${label}?`, confirmButton: "Stop" },
      }).handleUnsubscribe(new Request(url))
      const html = await response.text()

      expect(html).toContain("<title>Stop site reports? · Highseat</title>")
      expect(html).toContain('<img src="https://cdn.example.com/logo.svg" alt="Highseat">')
      expect(html).toContain("--accent: #4f46e5")
      expect(html).toContain('<button type="submit">Stop</button>')
    })

    it("renders each page with the given function, with a 400 for an invalid token", async () => {
      const notifications = createTestNotifications(undefined, {
        render: page =>
          page.kind === "confirm" ? `confirm:${page.label}:${page.actionUrl}` : page.kind,
      })

      const confirm = await notifications.handleUnsubscribe(new Request(url))
      const invalid = await notifications.handleUnsubscribe(
        post("https://app.example.com/api/unsubscribe?token=forged"),
      )

      expect([confirm.status, await confirm.text()]).toEqual([200, `confirm:Site reports:${url}`])
      expect([invalid.status, await invalid.text()]).toEqual([400, "invalid"])
    })

    it("answers 405 to other methods", async () => {
      const response = await createTestNotifications().handleUnsubscribe(
        new Request(url, { method: "DELETE" }),
      )

      expect(response.status).toBe(405)
    })
  })

  describe("options", () => {
    function create(unsubscribe: Omit<UnsubscribeOptions, "secret">) {
      return createNotifications({
        categories,
        channels: {},
        preferences: createMemoryPreferenceStore(new Map()),
        unsubscribe: { secret, ...unsubscribe },
      })
    }

    it.each([
      [{ url: "http://app.example.com/api/unsubscribe" }, "The unsubscribe URL must use HTTPS."],
      [
        {
          url: "https://app.example.com/api/unsubscribe",
          page: { accentColor: "red; background: url(x)" },
        },
        "is not a CSS color",
      ],
      [
        {
          url: "https://app.example.com/api/unsubscribe",
          page: { logoUrl: "javascript:alert(1)" },
        },
        "The unsubscribe page logo URL must be an absolute HTTP or HTTPS URL.",
      ],
      [
        { url: "https://app.example.com/api/unsubscribe", secret: "short" },
        "at least 32 characters",
      ],
    ])("throws for unsafe options: %#", (unsubscribe, message) => {
      expect(() => create(unsubscribe)).toThrow(message)
    })

    it("allows plain HTTP on localhost", () => {
      expect(() => create({ url: "http://localhost:3000/api/unsubscribe" })).not.toThrow()
    })
  })
})
