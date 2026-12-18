import { describe, expect, test } from "bun:test"
import {
  click,
  DESKTOP_WIDTH,
  listAxeViolations,
  PHONE_WIDTH,
  press,
  registerDom,
  render,
  resize,
} from "../../test-dom"

registerDom()

async function createDialog(open: boolean) {
  const { Dialog, DialogBody, DialogContent, DialogHeader } = await import("./dialog")

  return (
    <Dialog open={open}>
      <DialogContent>
        <DialogBody>
          <DialogHeader title="New goal" />
          <input aria-label="Name" />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

function getPopup() {
  const popup = document.querySelector<HTMLElement>('[role="dialog"]')
  if (!popup) throw new Error("No dialog is open")
  return popup
}

/** The sheet is a Base UI drawer popup, which names the direction it swipes away in. */
function isSheet(popup: HTMLElement) {
  return popup.hasAttribute("data-swipe-direction")
}

describe("Dialog", () => {
  test("keeps its shape and its form when the viewport crosses `sm` while open", async () => {
    for (const [from, to] of [
      [DESKTOP_WIDTH, PHONE_WIDTH],
      [PHONE_WIDTH, DESKTOP_WIDTH],
    ] as const) {
      await resize(from)
      const view = await render(await createDialog(true))

      const field = getPopup().querySelector("input")
      if (!field) throw new Error("No field")
      field.value = "Signups"
      const sheet = isSheet(getPopup())
      expect(sheet).toBe(from === PHONE_WIDTH)

      await resize(to)

      expect(getPopup().querySelector("input")).toBe(field)
      expect(field.value).toBe("Signups")
      expect(isSheet(getPopup())).toBe(sheet)

      await view.unmount()
    }
  })

  test("takes the shape of the viewport it opens in", async () => {
    await resize(DESKTOP_WIDTH)
    const view = await render(await createDialog(true))
    expect(isSheet(getPopup())).toBe(false)

    await view.rerender(await createDialog(false))
    await resize(PHONE_WIDTH)
    await view.rerender(await createDialog(true))
    expect(isSheet(getPopup())).toBe(true)

    await view.unmount()
  })
})

async function createSheet(open: boolean, onOpenChange?: (open: boolean) => void, width?: number) {
  const { Button } = await import("./button")
  const { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } = await import("./dialog")

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent width={width}>
        <SheetHeader
          title="Report #42"
          description="Submitted by Alex Morgan"
          actions={<Button variant="ghost" size="sm" aria-label="Next report" />}
        />
        <SheetBody>
          <input aria-label="Note" />
        </SheetBody>
        <SheetFooter>
          <Button size="sm">Resolve</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

describe("Sheet", () => {
  test("opens as a panel on the right edge from `sm` up", async () => {
    await resize(DESKTOP_WIDTH)
    const view = await render(await createSheet(true))
    const popup = getPopup()

    expect(popup.className).toContain("right-0")
    expect(popup.style.width).toBe("480px")
    expect(popup.hasAttribute("data-swipe-direction")).toBe(false)

    await view.unmount()
  })

  test("takes its width from `width` on the panel alone", async () => {
    await resize(DESKTOP_WIDTH)
    const view = await render(await createSheet(true, undefined, 560))

    expect(getPopup().style.width).toBe("560px")

    await view.unmount()
  })

  test("opens as the dialog's bottom sheet on a phone, at the phone's width", async () => {
    await resize(PHONE_WIDTH)
    const view = await render(await createSheet(true, undefined, 560))

    expect(getPopup().hasAttribute("data-swipe-direction")).toBe(true)
    expect(getPopup().style.width).toBe("")

    await view.unmount()
    await resize(DESKTOP_WIDTH)
  })

  test("names itself by its title and description", async () => {
    const view = await render(await createSheet(true))
    const popup = getPopup()
    const title = document.getElementById(popup.getAttribute("aria-labelledby") ?? "")
    const description = document.getElementById(popup.getAttribute("aria-describedby") ?? "")

    expect(title?.textContent).toBe("Report #42")
    expect(description?.textContent).toBe("Submitted by Alex Morgan")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("draws one close button, after the header actions", async () => {
    const view = await render(await createSheet(true))
    // The corner X stays in the tree for a sheet without a header, hidden by CSS once one is in.
    const buttons = getPopup().querySelectorAll(
      "button[aria-label]:not([data-slot=dialog-corner-close])",
    )
    const labels = [...buttons].map(button => button.getAttribute("aria-label"))

    expect(labels).toEqual(["Next report", "Close"])

    await view.unmount()
  })

  test("closes on Escape and on its close button, as a dialog does", async () => {
    const changes: boolean[] = []
    const view = await render(await createSheet(true, open => changes.push(open)))

    await press(getPopup(), "Escape")
    const close = getPopup().querySelector<HTMLElement>('button[aria-label="Close"]')
    if (!close) throw new Error("No close button")
    await click(close)

    expect(changes).toEqual([false, false])

    await view.unmount()
  })
})
