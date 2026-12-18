import { describe, expect, test } from "bun:test"
import { useState } from "react"
import { click, listAxeViolations, registerDom, render } from "../../test-dom"

registerDom()

function getButton(name: string) {
  const button = [...document.querySelectorAll("button")].find(item => item.textContent === name)
  if (!button) throw new Error(`No ${name} button`)
  return button
}

async function createField(props: { src?: string | null; uploading?: boolean }) {
  const { CoverImageField } = await import("./cover-image-field")

  return (
    <>
      <label htmlFor="cover">Cover image</label>
      <CoverImageField id="cover" aria-describedby="cover-hint" {...props} />
      <p id="cover-hint">PNG or JPG</p>
    </>
  )
}

describe("CoverImageField", () => {
  test("is a target that asks for an image while empty", async () => {
    const { CoverImageField } = await import("./cover-image-field")
    let adds = 0

    const view = await render(<CoverImageField id="cover" onAdd={() => adds++} />)
    const target = getButton("Add cover image")

    expect(target.id).toBe("cover")
    expect(target.className).toContain("aspect-[1.91/1]")
    await click(target)
    expect(adds).toBe(1)
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("shows the image with Replace and Remove when filled, each named by its own words", async () => {
    const { CoverImageField } = await import("./cover-image-field")
    const calls: string[] = []

    const view = await render(
      <>
        <label htmlFor="cover">Cover image</label>
        <CoverImageField
          id="cover"
          src="https://cdn.test/cover.png"
          alt="Cover"
          onReplace={() => calls.push("replace")}
          onRemove={() => calls.push("remove")}
        />
      </>,
    )

    const replace = getButton("Replace")
    expect(document.querySelector("img")?.getAttribute("alt")).toBe("Cover")
    expect(replace.id).toBe("cover")
    expect(replace.getAttribute("aria-label")).toBe("Replace")
    await click(replace)
    await click(getButton("Remove"))
    expect(calls).toEqual(["replace", "remove"])
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("moves focus to the empty target after Remove", async () => {
    const { CoverImageField } = await import("./cover-image-field")

    function Harness() {
      const [src, setSrc] = useState<string | null>("https://cdn.test/cover.png")
      return <CoverImageField src={src} onRemove={() => setSrc(null)} />
    }

    const view = await render(<Harness />)
    const remove = getButton("Remove")
    remove.focus()
    await click(remove)

    expect(document.activeElement).toBe(getButton("Add cover image"))

    await view.unmount()
  })

  test("keeps its controls in place, disabled, while a replacement uploads", async () => {
    const view = await render(await createField({ src: "blob:preview" }))
    const replace = getButton("Replace")
    replace.focus()

    await view.rerender(await createField({ src: "blob:preview", uploading: true }))

    expect(document.activeElement).toBe(replace)
    expect(replace.getAttribute("aria-disabled")).toBe("true")
    expect(getButton("Remove").getAttribute("aria-disabled")).toBe("true")
    expect(document.querySelector("output")?.textContent).toBe("Uploading…")

    await view.unmount()
  })

  test("shows an upload state, not the empty target, while a first file uploads", async () => {
    const view = await render(await createField({}))
    const target = getButton("Add cover image")
    target.focus()

    await view.rerender(await createField({ uploading: true }))

    expect(document.activeElement).toBe(target)
    expect(target.textContent).toBe("Uploading…")
    expect(target.getAttribute("aria-disabled")).toBe("true")
    expect(target.className).toContain("border-solid")

    await view.unmount()
  })

  test("keeps one status region mounted through the whole upload", async () => {
    const view = await render(await createField({}))
    const region = document.querySelector("output")
    expect(region?.textContent).toBe("")

    await view.rerender(await createField({ uploading: true }))
    await view.rerender(await createField({ src: "https://cdn.test/cover.png" }))

    expect(document.querySelector("output")).toBe(region)
    expect(region?.textContent).toBe("")

    await view.unmount()
  })
})
