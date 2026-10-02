import { describe, expect, test } from "bun:test"
import { DESKTOP_WIDTH, PHONE_WIDTH, registerDom, render, resize } from "../test-dom"

registerDom()

async function createMenu(open: boolean) {
  const { Menu, MenuContent, MenuItem, MenuRadioGroup, MenuRadioItem, MenuTrigger } =
    await import("./menu")

  return (
    <Menu open={open} modal={false}>
      <MenuTrigger>Range</MenuTrigger>
      <MenuContent label="Date range">
        <MenuRadioGroup value="7d">
          <MenuRadioItem value="today">Today</MenuRadioItem>
          <MenuRadioItem value="7d">Last 7 days</MenuRadioItem>
        </MenuRadioGroup>
        <MenuItem>Edit…</MenuItem>
      </MenuContent>
    </Menu>
  )
}

function getPopup() {
  const popup = document.querySelector<HTMLElement>('[role="menu"]')
  if (!popup) throw new Error("No menu is open")
  return popup
}

/** The sheet pins its positioner to the bottom edge instead of to the trigger. */
function isSheet(popup: HTMLElement) {
  return popup.parentElement?.style.bottom === "0px"
}

describe("Menu", () => {
  test("keeps its shape and its rows when the viewport crosses `sm` while open", async () => {
    for (const [from, to] of [
      [DESKTOP_WIDTH, PHONE_WIDTH],
      [PHONE_WIDTH, DESKTOP_WIDTH],
    ] as const) {
      await resize(from)
      const view = await render(await createMenu(true))

      const popup = getPopup()
      const sheet = isSheet(popup)
      expect(sheet).toBe(from === PHONE_WIDTH)

      await resize(to)

      expect(getPopup()).toBe(popup)
      expect(isSheet(popup)).toBe(sheet)

      await view.unmount()
    }
  })

  test("opens as a sheet under `sm`, with every kind of row and its label as the heading", async () => {
    await resize(PHONE_WIDTH)
    const view = await render(await createMenu(true))
    const popup = getPopup()

    expect(isSheet(popup)).toBe(true)
    expect(popup.getAttribute("aria-label")).toBe("Date range")
    expect(popup.querySelector("p")?.textContent).toBe("Date range")
    expect(popup.querySelectorAll('[role="menuitemradio"]')).toHaveLength(2)
    expect(popup.querySelector('[aria-checked="true"]')?.textContent).toBe("Last 7 days")
    expect(popup.querySelector('[role="menuitem"]')?.textContent).toBe("Edit…")

    await view.unmount()
  })

  test("takes the shape of the viewport it opens in", async () => {
    await resize(PHONE_WIDTH)
    const view = await render(await createMenu(true))
    expect(isSheet(getPopup())).toBe(true)

    await view.rerender(await createMenu(false))
    await resize(DESKTOP_WIDTH)
    await view.rerender(await createMenu(true))
    expect(isSheet(getPopup())).toBe(false)

    await view.unmount()
  })
})
