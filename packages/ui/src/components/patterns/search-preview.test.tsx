import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../../test-dom"

registerDom()

describe("formatSearchUrl", () => {
  test("reads an absolute URL as a breadcrumb", async () => {
    const { formatSearchUrl } = await import("./search-preview")

    expect(formatSearchUrl("https://www.dirstarter.com/categories/design-tools?page=2#top")).toBe(
      "dirstarter.com › categories › design-tools",
    )
    expect(formatSearchUrl("https://dirstarter.com/")).toBe("dirstarter.com")
    expect(formatSearchUrl("https://example.com/caf%C3%A9")).toBe("example.com › café")
  })

  test("keeps text that is not an absolute URL", async () => {
    const { formatSearchUrl } = await import("./search-preview")

    expect(formatSearchUrl("/categories/design-tools")).toBe("/categories/design-tools")
    expect(formatSearchUrl("")).toBe("")
  })
})

describe("SearchPreview", () => {
  test("shows the site, the breadcrumb, the title and the description", async () => {
    const { SearchPreview } = await import("./search-preview")

    const view = await render(
      <SearchPreview
        site="Dirstarter"
        url="https://dirstarter.com/categories/design-tools"
        title="Best Design Tools in 2026"
        description="Compare 128 design tools."
      />,
    )

    const text = [...document.querySelectorAll("span, p")].map(node => node.textContent)
    expect(text).toContain("Dirstarter")
    expect(text).toContain("dirstarter.com › categories › design-tools")
    expect(text).toContain("Best Design Tools in 2026")
    expect(text).toContain("Compare 128 design tools.")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("clamps the title to one line and the description to two", async () => {
    const { SearchPreview } = await import("./search-preview")

    const view = await render(
      <SearchPreview site="Dirstarter" url="dirstarter.com" title="Title" description="Text" />,
    )

    const [title, description] = document.querySelectorAll("p")
    expect(title?.className).toContain("truncate")
    expect(description?.className).toContain("line-clamp-2")

    await view.unmount()
  })
})
