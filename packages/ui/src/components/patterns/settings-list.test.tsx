import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../../test-dom"

registerDom()

describe("SettingsList", () => {
  test("moves from loading to retry and then empty when no rows render", async () => {
    const { SettingsList } = await import("./settings-list")
    const props = { id: "keys", title: "API keys", empty: "No keys", children: [null, false] }
    const view = await render(
      <SettingsList
        {...props}
        loading
        error="Try again"
        skeleton={{ leading: true, actions: false, below: true }}
      />,
    )
    const section = document.getElementById("keys")
    expect(section?.getAttribute("aria-busy")).toBe("true")
    expect(section?.textContent).toBe("API keys")
    // Each of the three rows hides its leading icon, name, detail and copy field.
    expect(section?.querySelectorAll('[aria-hidden="true"]')).toHaveLength(12)

    await view.rerender(<SettingsList {...props} error="Try again" />)
    expect(section?.hasAttribute("aria-busy")).toBe(false)
    expect(section?.textContent).toBe("API keysTry again")
    await view.rerender(<SettingsList {...props} error={false} />)
    expect(section?.textContent).toBe("API keysNo keys")
    await view.unmount()
  })

  test("keeps the focused row during refresh and after a failed refresh", async () => {
    const { SettingsList, SettingsListRow } = await import("./settings-list")
    const props = {
      title: "API keys",
      empty: "No keys",
      children: (
        <SettingsListRow
          name="Reporting"
          detail="Never used"
          actions={<button type="button">Edit Reporting</button>}
        />
      ),
    }
    const view = await render(<SettingsList {...props} />)
    const button = document.querySelector("button")
    button?.focus()
    await view.rerender(<SettingsList {...props} loading />)
    expect(document.activeElement).toBe(button)
    await view.rerender(<SettingsList {...props} error="Try again" />)
    expect(document.activeElement).toBe(button)
    expect(document.body.textContent).toBe("API keysReportingNever usedEdit Reporting")
    expect(await listAxeViolations()).toEqual([])
    await view.unmount()
  })
})
