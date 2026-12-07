import { afterEach, describe, expect, test } from "bun:test"
import { DESKTOP_WIDTH, PHONE_WIDTH, registerDom, render, resize } from "../test-dom"

registerDom()

afterEach(async () => {
  await resize(PHONE_WIDTH)
})

function getHeader() {
  const header = document.querySelector<HTMLElement>("[data-header]")
  if (!header) throw new Error("No header")
  return header
}

describe("SectionHeader", () => {
  test("pins a sticky page header from lg and keeps it in place at rest", async () => {
    const { SectionHeader } = await import("./section-header")

    const view = await render(<SectionHeader data-header size="page" sticky title="Tools" />)

    const header = getHeader()
    expect(header.className).toContain("lg:sticky")
    expect(header.hasAttribute("data-stuck")).toBe(false)

    await view.unmount()
  })

  test("leaves a header without sticky in the page's flow", async () => {
    const { SectionHeader } = await import("./section-header")

    await resize(DESKTOP_WIDTH)
    const view = await render(<SectionHeader data-header size="page" title="Tools" />)

    expect(getHeader().className).not.toContain("sticky")
    expect(document.documentElement.style.scrollPaddingTop).toBe("")

    await view.unmount()
  })

  test("puts its height on the document while it is pinned on a wide screen", async () => {
    const { SectionHeader } = await import("./section-header")

    await resize(DESKTOP_WIDTH)
    const view = await render(<SectionHeader data-header size="page" sticky title="Tools" />)

    expect(document.documentElement.style.getPropertyValue("--page-header-height")).toMatch(/px$/)

    await view.unmount()
    expect(document.documentElement.style.getPropertyValue("--page-header-height")).toBe("")
  })

  test("clears the scroll padding it set once it unmounts", async () => {
    const { SectionHeader } = await import("./section-header")

    await resize(DESKTOP_WIDTH)
    const view = await render(<SectionHeader data-header size="page" sticky title="Tools" />)
    await view.unmount()

    expect(document.documentElement.style.scrollPaddingTop).toBe("")
  })

  test("draws its tabs on a row of their own after the title and actions, even unwrapped", async () => {
    const { SectionHeader } = await import("./section-header")

    const view = await render(
      <SectionHeader
        data-header
        wrap={false}
        title="Users"
        actions={<button type="button">Invite</button>}
        tabs={<div data-tabs />}
      />,
    )

    const header = getHeader()
    expect(header.lastElementChild?.querySelector("[data-tabs]")).not.toBeNull()
    expect(header.className).toContain("flex-wrap")

    await view.unmount()
  })

  test("drops a pinned header's bottom padding under its tabs and keeps its hairline", async () => {
    const { SectionHeader } = await import("./section-header")

    const view = await render(
      <SectionHeader data-header sticky title="Users" tabs={<div data-tabs />} />,
    )

    const classes = getHeader().className.split(" ")
    expect(classes).toContain("lg:pb-0")
    expect(classes).toContain("lg:mb-0")
    expect(classes).toContain("lg:data-stuck:before:border-edge")
    expect(classes).toContain("lg:data-stuck:[--tabs-edge:transparent]")
    expect(classes).not.toContain("lg:pb-3")
    expect(classes).not.toContain("lg:-mb-3")
    expect(classes).toContain("lg:pt-5")

    await view.unmount()
  })
})
