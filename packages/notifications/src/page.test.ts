import { describe, expect, it } from "bun:test"
import { renderUnsubscribePage } from "~/index"

describe("renderUnsubscribePage", () => {
  it.each([
    ["Site reports", "site reports"],
    ["Product Updates", "product updates"],
    ["SEO reports", "SEO reports"],
    ["GitHub alerts", "GitHub alerts"],
  ])("reads the label %j as %j inside a sentence", (label, expected) => {
    const html = renderUnsubscribePage({ kind: "unsubscribed", label })

    expect(html).toContain(`You won&#39;t receive ${expected} emails anymore.`)
  })

  it("escapes the label, the URL and the wording", () => {
    const html = renderUnsubscribePage(
      { kind: "confirm", label: "<b>Alerts</b>", actionUrl: 'https://app.example.com/u?token=a"b' },
      { productName: "Tom & Jerry" },
    )

    expect(html).toContain("&#60;b&#62;Alerts&#60;/b&#62;")
    expect(html).toContain('action="https://app.example.com/u?token=a&#34;b"')
    expect(html).toContain('<div class="brand">Tom &#38; Jerry</div>')
    expect(html).not.toContain("<b>")
  })

  it("follows the reader's dark mode", () => {
    const html = renderUnsubscribePage({ kind: "invalid" })

    expect(html).toContain("@media (prefers-color-scheme: dark)")
    expect(html).toContain("<h1>This link doesn&#39;t work</h1>")
  })

  it("keeps a custom accent color in dark mode", () => {
    const html = renderUnsubscribePage({ kind: "invalid" }, { accentColor: "oklch(0.5 0.2 270)" })

    expect(html.match(/--accent: oklch\(0\.5 0\.2 270\)/g)).toHaveLength(2)
  })

  it("leaves the preferences link out when there is no preferences page", () => {
    expect(renderUnsubscribePage({ kind: "unsubscribed", label: "Reports" })).not.toContain("<a ")
  })

  it.each([
    [{ accentColor: "red}</style><script>alert(1)</script><style>" }, "is not a CSS color"],
    [{ accentColor: "red;", render: () => "" }, "is not a CSS color"],
    [{ logoUrl: "javascript:alert(1)" }, "must be an absolute HTTP or HTTPS URL"],
    [{ logoUrl: "/logo.svg" }, "must be an absolute HTTP or HTTPS URL"],
  ])("throws for options that could break out of the page: %j", (options, message) => {
    expect(() => renderUnsubscribePage({ kind: "invalid" }, options)).toThrow(message)
  })
})
