import { describe, expect, test } from "bun:test"
import { click, registerDom, render } from "../test-dom"

registerDom()

async function renderShell() {
  const { Shell, RailBottom, RailTop } = await import("./shell")
  const { Nav, NavLink } = await import("./nav")

  return render(
    <Shell
      top={
        <RailTop aria-label="Current workspace">
          <button type="button">Acme</button>
        </RailTop>
      }
      nav={
        <Nav aria-label="Workspace">
          <NavLink href="#links">Links</NavLink>
        </Nav>
      }
      footer={
        <RailBottom aria-label="Account">
          <button type="button">Ada</button>
        </RailBottom>
      }
      header={<span>Acme</span>}
    >
      <h1>Links</h1>
    </Shell>,
  )
}

function findToggle() {
  return document.querySelector<HTMLButtonElement>('button[aria-label$="the menu"]')
}

describe("Shell", () => {
  test("lays out the skip link, the rail and the main content", async () => {
    const view = await renderShell()

    const skip = document.querySelector('a[href="#main"]')
    expect(skip?.textContent).toBe("Skip to content")
    expect(document.querySelector("main#main h1")?.textContent).toBe("Links")
    expect(document.querySelector('aside nav[aria-label="Current workspace"]')).not.toBeNull()
    expect(document.querySelector('aside nav[aria-label="Account"]')).not.toBeNull()

    await view.unmount()
  })

  test("opens the drawer from the bar and closes it on a link", async () => {
    const view = await renderShell()

    const toggle = findToggle()
    expect(toggle?.getAttribute("aria-expanded")).toBe("false")
    if (!toggle) throw new Error("No drawer toggle")

    await click(toggle)
    expect(findToggle()?.getAttribute("aria-label")).toBe("Close the menu")

    // The drawer holds the rows and the footer, but not the rail's top.
    const drawerLink = [...document.querySelectorAll("a")].find(
      link => link.textContent === "Links" && !link.closest("aside"),
    )
    expect(drawerLink).toBeDefined()
    if (!drawerLink) throw new Error("No link in the drawer")
    expect(document.querySelectorAll('nav[aria-label="Current workspace"]')).toHaveLength(1)

    await click(drawerLink)
    expect(findToggle()?.getAttribute("aria-label")).toBe("Open the menu")

    await view.unmount()
  })
})
