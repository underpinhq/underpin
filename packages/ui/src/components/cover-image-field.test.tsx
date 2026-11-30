import { describe, expect, test } from "bun:test"
import { click, listAxeViolations, registerDom, render } from "../test-dom"

registerDom()

function getButton(name: string) {
  const button = [...document.querySelectorAll("button")].find(item => item.textContent === name)
  if (!button) throw new Error(`No ${name} button`)
  return button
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

  test("shows the image with Replace and Remove when filled", async () => {
    const { CoverImageField } = await import("./cover-image-field")
    const calls: string[] = []

    const view = await render(
      <CoverImageField
        id="cover"
        src="https://cdn.test/cover.png"
        alt="Cover"
        onReplace={() => calls.push("replace")}
        onRemove={() => calls.push("remove")}
      />,
    )

    expect(document.querySelector("img")?.getAttribute("alt")).toBe("Cover")
    expect(getButton("Replace").id).toBe("cover")
    await click(getButton("Replace"))
    await click(getButton("Remove"))
    expect(calls).toEqual(["replace", "remove"])

    await view.unmount()
  })

  test("veils the preview while it uploads", async () => {
    const { CoverImageField } = await import("./cover-image-field")

    const view = await render(<CoverImageField src="blob:preview" uploading />)

    expect(document.querySelector("output")?.textContent).toBe("Uploading…")
    expect(document.querySelectorAll("button")).toHaveLength(0)

    await view.unmount()
  })
})
