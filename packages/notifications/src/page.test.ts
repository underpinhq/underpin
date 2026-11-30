import { describe, expect, it } from "bun:test"
import { renderUnsubscribePage, toSentenceLabel } from "~/page"

describe("toSentenceLabel", () => {
  it.each([
    ["Site reports", "site reports"],
    ["Getting started", "getting started"],
    ["Product Updates", "product updates"],
    ["SEO reports", "SEO reports"],
    ["GitHub alerts", "GitHub alerts"],
  ])("reads %j as %j", (label, expected) => {
    expect(toSentenceLabel(label)).toBe(expected)
  })
})

describe("renderUnsubscribePage", () => {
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
    const html = renderUnsubscribePage({ kind: "unsubscribed", label: "Reports" })

    expect(html).toContain("You won&#39;t receive reports emails anymore.")
    expect(html).not.toContain("<a ")
  })
})
