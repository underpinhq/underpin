import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../../test-dom"

registerDom()

describe("DetailLayout", () => {
  test("puts the main column first and the side column's slots in order", async () => {
    const { DetailLayout } = await import("./detail-layout")

    const view = await render(
      <DetailLayout
        status={<section>Status</section>}
        aside={<section>Advertiser</section>}
        asideFooter={<dl aria-label="Record" />}
      >
        <section>Creative</section>
      </DetailLayout>,
    )

    const [main, side] = document.body.firstElementChild?.firstElementChild?.children ?? []

    expect(main?.textContent).toBe("Creative")
    expect([...(side?.children ?? [])].map(slot => slot.textContent || slot.tagName)).toEqual([
      "Status",
      "Advertiser",
      "DL",
    ])
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("moves the status card above the main column under lg", async () => {
    const { DetailLayout } = await import("./detail-layout")

    const view = await render(
      <DetailLayout status={<section>Status</section>}>
        <section>Creative</section>
      </DetailLayout>,
    )

    const side = document.body.firstElementChild?.firstElementChild?.lastElementChild

    expect(side?.className).toContain("max-lg:contents")
    expect(side?.firstElementChild?.className).toContain("max-lg:-order-1")

    await view.unmount()
  })

  test("renders one column when every side slot is empty", async () => {
    const { DetailLayout } = await import("./detail-layout")

    const view = await render(
      <DetailLayout aside={false}>
        <section>Creative</section>
      </DetailLayout>,
    )

    const layout = document.body.firstElementChild?.firstElementChild

    expect(layout?.children).toHaveLength(1)
    expect(layout?.className).not.toContain("lg:grid-cols")

    await view.unmount()
  })

  test("pins the side column only while it fits the window", async () => {
    const { DetailLayout } = await import("./detail-layout")

    const view = await render(
      <DetailLayout sticky aside={<section>Advertiser</section>}>
        <section>Creative</section>
      </DetailLayout>,
    )

    // happy-dom lays nothing out, so the column measures 0px tall and fits.
    const side = document.body.firstElementChild?.firstElementChild?.lastElementChild

    expect(side?.className).toContain("lg:sticky")

    await view.unmount()
  })
})
