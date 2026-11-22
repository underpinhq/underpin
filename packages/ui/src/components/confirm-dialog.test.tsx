import { describe, expect, mock, test } from "bun:test"
import { click, registerDom, render } from "../test-dom"

registerDom()

function findButton(name: string) {
  return [...document.querySelectorAll("button")].find(button => button.textContent === name)
}

function getButton(name: string) {
  const button = findButton(name)
  if (!button) throw new Error(`No button named ${name}`)
  return button
}

/** Types into a React-controlled input: the native setter, then the event React listens for. */
async function typeInto(input: HTMLInputElement, value: string) {
  const { act } = await import("react")
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")

  await act(async () => {
    descriptor?.set?.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

describe("ConfirmDialog", () => {
  test("runs the action and closes once its promise resolves", async () => {
    const { ConfirmDialog } = await import("./confirm-dialog")
    const onOpenChange = mock((_open: boolean) => {})
    const onConfirm = mock(() => Promise.resolve())

    const view = await render(
      <ConfirmDialog
        open
        title="Delete this share link?"
        description="Anyone with the link loses access."
        action="Delete share link"
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />,
    )

    expect(getButton("Cancel")).toBeDefined()
    await click(getButton("Delete share link"))

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenLastCalledWith(false)

    await view.unmount()
  })

  test("stays open and reports a rejected action", async () => {
    const { ConfirmDialog } = await import("./confirm-dialog")
    const failure = new Error("Network down")
    const onOpenChange = mock((_open: boolean) => {})
    const onError = mock((_error: unknown) => {})

    const view = await render(
      <ConfirmDialog
        open
        title="Remove this member?"
        description="They lose access to every site."
        action="Remove member"
        onOpenChange={onOpenChange}
        onConfirm={() => Promise.reject(failure)}
        onError={onError}
      />,
    )

    await click(getButton("Remove member"))

    expect(onError).toHaveBeenCalledWith(failure)
    expect(onOpenChange).not.toHaveBeenCalled()

    await view.unmount()
  })

  test("unlocks a typed confirmation only on the exact text", async () => {
    const { ConfirmDialog } = await import("./confirm-dialog")
    const onConfirm = mock(() => {})

    const view = await render(
      <ConfirmDialog
        open
        title="Delete example.com?"
        description="Its stats are deleted with it."
        action="Delete site"
        confirmText="example.com"
        onConfirm={onConfirm}
      />,
    )

    expect(document.body.textContent).toContain("This cannot be undone.")
    const input = document.querySelector<HTMLInputElement>('[role="dialog"] input')
    if (!input) throw new Error("No confirmation field")
    expect(input.labels?.[0]?.textContent).toBe("Type example.com to confirm")

    await typeInto(input, "example")
    await click(getButton("Delete site"))
    expect(onConfirm).not.toHaveBeenCalled()

    await typeInto(input, "example.com")
    await click(getButton("Delete site"))
    expect(onConfirm).toHaveBeenCalledTimes(1)

    await view.unmount()
  })

  test("takes its labels as props", async () => {
    const { ConfirmDialog } = await import("./confirm-dialog")

    const view = await render(
      <ConfirmDialog
        open
        title="Supprimer ce site ?"
        description="Ses statistiques sont supprimées."
        action="Supprimer"
        confirmText="example.com"
        cancelLabel="Annuler"
        irreversibleLabel="Action irréversible."
        formatConfirmTextLabel={text => `Saisissez ${text}`}
        onConfirm={() => {}}
      />,
    )

    expect(findButton("Annuler")).toBeDefined()
    expect(findButton("Cancel")).toBeUndefined()
    expect(document.body.textContent).toContain("Action irréversible.")
    expect(document.body.textContent).toContain("Saisissez example.com")

    await view.unmount()
  })

  test("opens from its own trigger without `open`", async () => {
    const { ConfirmDialog } = await import("./confirm-dialog")

    const view = await render(
      <ConfirmDialog
        trigger={<button type="button">Revoke</button>}
        title="Revoke this API key?"
        description="Anything using it stops working."
        action="Revoke key"
        onConfirm={() => {}}
      />,
    )

    expect(document.querySelector('[role="dialog"]')).toBeNull()
    await click(getButton("Revoke"))
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()

    await view.unmount()
  })
})

describe("ConfirmItemDialog", () => {
  test("words the dialog from the item and runs the action on it", async () => {
    const { ConfirmItemDialog } = await import("./confirm-dialog")
    const onConfirm = mock((_item: { name: string }) => Promise.resolve())
    const onClose = mock(() => {})

    const view = await render(
      <ConfirmItemDialog
        item={{ name: "Signups" }}
        title={goal => `Delete ${goal.name}?`}
        description={() => "Its conversions are deleted with it."}
        action="Delete goal"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    )

    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Delete Signups?")
    await click(getButton("Delete goal"))

    expect(onConfirm).toHaveBeenCalledWith({ name: "Signups" })
    expect(onClose).toHaveBeenCalledTimes(1)

    await view.unmount()
  })
})
