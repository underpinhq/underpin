import { afterEach, describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../test-dom"

registerDom()

// happy-dom fetches no image, so Base UI would keep the fallback up. Reading every image as
// decoded makes it render the `<img>`.
const stubbed = new Map<string, PropertyDescriptor | undefined>()

function loadImages() {
  for (const [key, value] of Object.entries({ complete: true, naturalWidth: 64 })) {
    stubbed.set(key, Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, key))

    Object.defineProperty(HTMLImageElement.prototype, key, {
      configurable: true,
      get: () => value,
    })
  }
}

afterEach(() => {
  for (const [key, descriptor] of stubbed) {
    if (descriptor) Object.defineProperty(HTMLImageElement.prototype, key, descriptor)
  }

  stubbed.clear()
})

describe("EntityAvatar", () => {
  test("is hidden from assistive tech beside a visible name", async () => {
    const { EntityAvatar } = await import("./entity-avatar")

    const view = await render(
      <p>
        <EntityAvatar name="Piotr Kulpinski" src="https://example.com/photo.png" />
        Piotr Kulpinski
      </p>,
    )

    expect(document.querySelector('[aria-hidden="true"]')?.textContent).toBe("PK")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("takes its name from `label` when it stands alone", async () => {
    const { EntityAvatar } = await import("./entity-avatar")

    const view = await render(<EntityAvatar name="Acme" label="Acme" />)

    expect(document.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Acme")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("keeps a character outside the basic plane whole in the initials", async () => {
    const { EntityAvatar } = await import("./entity-avatar")

    const view = await render(<EntityAvatar name="🚀 Rocket  Labs" />)

    expect(document.body.textContent).toBe("🚀R")

    await view.unmount()
  })

  test.each([
    ["md", "rounded-lg", "p-0.5", "rounded-md"],
    ["lg", "rounded-xl", "p-1", "rounded-lg"],
  ] as const)(
    "insets the frame at %s and rounds the image inside it",
    async (size, frameRadius, inset, imageRadius) => {
      loadImages()
      const { EntityAvatar } = await import("./entity-avatar")

      const view = await render(<EntityAvatar name="Acme" size={size} src="/logo.png" />)
      const root = document.querySelector('[aria-hidden="true"]')
      const image = document.querySelector("img")

      expect(root?.classList).toContain(frameRadius)
      expect(root?.classList).toContain(inset)
      expect(image?.classList).toContain(imageRadius)
      expect(image?.classList).toContain("p-0")

      await view.unmount()
    },
  )

  test("draws a flush image edge to edge, clipped by the frame", async () => {
    loadImages()
    const { EntityAvatar } = await import("./entity-avatar")

    const view = await render(<EntityAvatar flush name="Acme" size="lg" src="/logo.png" />)
    const root = document.querySelector('[aria-hidden="true"]')
    const image = document.querySelector("img")

    expect(root?.classList).toContain("rounded-xl")
    expect(root?.classList).toContain("p-0")
    expect(root?.classList).not.toContain("p-1")
    expect(image?.classList).toContain("rounded-none")

    await view.unmount()
  })

  test("spreads the fallback over the padded frame", async () => {
    const { EntityAvatar } = await import("./entity-avatar")

    const view = await render(<EntityAvatar name="Acme" size="md" />)
    const fallback = document.querySelector('[aria-hidden="true"] > span')

    expect(fallback?.textContent).toBe("A")
    expect(fallback?.classList).toContain("absolute")
    expect(fallback?.classList).toContain("inset-0")

    await view.unmount()
  })
})
