import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../test-dom"

registerDom()

describe("Callout", () => {
  test("a callout on the page from the start is a note, whatever its tone", async () => {
    const { Callout, CalloutText } = await import("./callout")

    const view = await render(
      <Callout variant="danger">
        <CalloutText>This cannot be undone.</CalloutText>
      </Callout>,
    )

    expect(document.querySelector('[role="note"]')).not.toBeNull()
    expect(document.querySelector('[role="alert"]')).toBeNull()
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("a live callout takes the role that announces it", async () => {
    const { Callout, CalloutText } = await import("./callout")

    const view = await render(
      <>
        <Callout variant="danger" live="assertive">
          <CalloutText>The invite has expired.</CalloutText>
        </Callout>
        <Callout variant="success" live="polite">
          <CalloutText>Saved.</CalloutText>
        </Callout>
      </>,
    )

    expect(document.querySelector('[role="alert"]')?.textContent).toBe("The invite has expired.")
    expect(document.querySelector('[role="status"]')?.textContent).toBe("Saved.")

    await view.unmount()
  })
})
