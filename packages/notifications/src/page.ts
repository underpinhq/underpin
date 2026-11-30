// What the unsubscribe endpoint shows a reader who opened it in a browser.
export type UnsubscribePage =
  // A GET with a valid token: a form that confirms with a POST to `actionUrl`.
  | { kind: "confirm"; label: string; actionUrl: string }
  // A POST that turned the category off. `preferencesUrl` carries the token when set.
  | { kind: "unsubscribed"; label: string; preferencesUrl?: string }
  // A token that is forged, mangled or names a category that cannot be turned off.
  | { kind: "invalid" }

// The page's wording. `label` is the category label in lower case, ready for a sentence, such as
// "site reports".
export interface UnsubscribePageText {
  confirmTitle: (label: string) => string
  confirmBody: (label: string) => string
  confirmButton: string
  unsubscribedTitle: string
  unsubscribedBody: (label: string) => string
  preferencesLink: string
  invalidTitle: string
  invalidBody: string
}

export interface UnsubscribePageOptions {
  // Shown above the message, and in the page title.
  productName?: string
  // An absolute HTTP or HTTPS image URL, shown above the message in place of the product name.
  logoUrl?: string
  // The button color, as a hex, `rgb()`, `hsl()` or `oklch()` color. The button text is
  // white, so pick a color dark enough for it.
  accentColor?: string
  text?: Partial<UnsubscribePageText>
  // Replaces the whole page. Escape anything it puts in the HTML.
  render?: (page: UnsubscribePage) => string
}

const DEFAULT_TEXT: UnsubscribePageText = {
  confirmTitle: label => `Unsubscribe from ${label} emails?`,
  confirmBody: label => `You'll no longer receive ${label} emails. Other emails keep coming.`,
  confirmButton: "Unsubscribe",
  unsubscribedTitle: "You're unsubscribed",
  unsubscribedBody: label => `You won't receive ${label} emails anymore.`,
  preferencesLink: "Manage email preferences",
  invalidTitle: "This link doesn't work",
  invalidBody:
    "The unsubscribe link is not valid. Use the link in a recent email, or change your email preferences in your account.",
}

// Colors that are safe inside a style attribute: no quotes, semicolons or braces.
const COLOR_PATTERN =
  /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab)\([0-9a-z\s.,%/+-]+\)|[a-z]+)$/i

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`)
}

// A word with only its first letter capitalized, such as "Reports", reads in lower case inside a
// sentence. "SEO" and "GitHub" keep their case.
export function toSentenceLabel(label: string): string {
  return label
    .split(" ")
    .map(word => (word.slice(1) === word.slice(1).toLowerCase() ? word.toLowerCase() : word))
    .join(" ")
}

function isHttpUrl(url: string): boolean {
  try {
    return ["https:", "http:"].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

// Throws for an accent color or a logo URL that could break out of the page's HTML or CSS.
export function assertPageOptions({ logoUrl, accentColor }: UnsubscribePageOptions): void {
  if (accentColor !== undefined && !COLOR_PATTERN.test(accentColor)) {
    throw new Error(`The unsubscribe page accent color "${accentColor}" is not a CSS color.`)
  }

  if (logoUrl !== undefined && !isHttpUrl(logoUrl)) {
    throw new Error("The unsubscribe page logo URL must be an absolute HTTP or HTTPS URL.")
  }
}

function getStyles(accentColor: string | undefined): string {
  const accent = accentColor ?? "#18181b"
  const darkAccent = accentColor ?? "#fafafa"
  const darkAccentText = accentColor ? "#fff" : "#18181b"

  return `
:root { color-scheme: light dark; --bg: #f4f4f5; --card: #fff; --text: #18181b; --muted: #52525b; --border: #e4e4e7; --accent: ${accent}; --accent-text: #fff }
@media (prefers-color-scheme: dark) { :root { --bg: #09090b; --card: #18181b; --text: #fafafa; --muted: #a1a1aa; --border: #27272a; --accent: ${darkAccent}; --accent-text: ${darkAccentText} } }
* { box-sizing: border-box }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; background: var(--bg); color: var(--text); font: 16px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif }
main { width: 100%; max-width: 26rem; padding: 2rem; background: var(--card); border: 1px solid var(--border); border-radius: 1rem; box-shadow: 0 1px 2px rgb(0 0 0 / 0.04), 0 8px 24px rgb(0 0 0 / 0.06) }
.brand { display: block; margin: 0 0 1.5rem; font-weight: 600; font-size: 0.9375rem }
.brand img { display: block; max-height: 2rem; max-width: 10rem }
h1 { margin: 0 0 0.5rem; font-size: 1.25rem; line-height: 1.3; text-wrap: balance }
p { margin: 0; color: var(--muted); text-wrap: pretty }
form { margin: 1.5rem 0 0 }
button { width: 100%; padding: 0.625rem 1rem; border: 0; border-radius: 0.5rem; background: var(--accent); color: var(--accent-text); font: inherit; font-weight: 500; cursor: pointer }
button:hover { opacity: 0.9 }
button:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
a { color: var(--text); text-underline-offset: 2px }
.link { margin: 1.5rem 0 0; font-size: 0.875rem }`
}

function getBrand({ productName, logoUrl }: UnsubscribePageOptions): string {
  if (logoUrl) {
    return `<div class="brand"><img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(productName ?? "")}"></div>`
  }

  return productName ? `<div class="brand">${escapeHtml(productName)}</div>` : ""
}

function getContent(page: UnsubscribePage, text: UnsubscribePageText): [string, string] {
  if (page.kind === "invalid") {
    return [text.invalidTitle, `<p>${escapeHtml(text.invalidBody)}</p>`]
  }

  const label = toSentenceLabel(page.label)

  if (page.kind === "confirm") {
    return [
      text.confirmTitle(label),
      `<p>${escapeHtml(text.confirmBody(label))}</p><form method="post" action="${escapeHtml(page.actionUrl)}"><button type="submit">${escapeHtml(text.confirmButton)}</button></form>`,
    ]
  }

  const link = page.preferencesUrl
    ? `<p class="link"><a href="${escapeHtml(page.preferencesUrl)}">${escapeHtml(text.preferencesLink)}</a></p>`
    : ""

  return [text.unsubscribedTitle, `<p>${escapeHtml(text.unsubscribedBody(label))}</p>${link}`]
}

// The default page: one centered card that follows the reader's light or dark mode. Throws for
// an accent color or a logo URL that `assertPageOptions` refuses.
export function renderUnsubscribePage(
  page: UnsubscribePage,
  options: UnsubscribePageOptions = {},
): string {
  assertPageOptions(options)

  if (options.render) {
    return options.render(page)
  }

  const text = { ...DEFAULT_TEXT, ...options.text }
  const [title, body] = getContent(page, text)
  const documentTitle = options.productName ? `${title} · ${options.productName}` : title

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(documentTitle)}</title><style>${getStyles(options.accentColor)}</style></head><body><main>${getBrand(options)}<h1>${escapeHtml(title)}</h1>${body}</main></body></html>`
}
