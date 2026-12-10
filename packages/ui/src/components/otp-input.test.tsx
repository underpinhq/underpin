import { describe, expect, mock, test } from "bun:test"
import { listAxeViolations, press, registerDom, render } from "../test-dom"

registerDom()

function getInput() {
  const input = document.querySelector("input")
  if (!input) throw new Error("No input")
  return input
}

function getSlots() {
  return [
    ...document.querySelectorAll<HTMLElement>('[data-slot="otp-input"] [aria-hidden] > div > div'),
  ]
}

function readSlots() {
  return getSlots().map(slot => slot.textContent)
}

/** Types into the React-controlled input: the native setter, then the event React listens for. */
async function type(text: string, caret = text.length) {
  const { act } = await import("react")
  const input = getInput()
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")

  await act(async () => {
    descriptor?.set?.call(input, text)
    input.setSelectionRange(caret, caret)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

async function paste(text: string) {
  const { act } = await import("react")
  const event = new Event("paste", { bubbles: true, cancelable: true })
  Object.assign(event, { clipboardData: { getData: () => text } })

  await act(async () => {
    getInput().dispatchEvent(event)
  })
  return event
}

async function focus() {
  const { act } = await import("react")

  await act(async () => getInput().focus())
}

function root() {
  return document.querySelector('[data-slot="otp-input"]')
}

describe("OtpInput", () => {
  test("is one labelled text field for one-time codes behind slots a reader skips", async () => {
    const { OtpInput } = await import("./otp-input")

    const view = await render(<OtpInput aria-label="Code" />)

    const input = getInput()
    expect(document.querySelectorAll("input")).toHaveLength(1)
    expect(input.getAttribute("autocomplete")).toBe("one-time-code")
    expect(input.getAttribute("inputmode")).toBe("numeric")
    expect(input.getAttribute("maxlength")).toBeNull()
    expect(getSlots()).toHaveLength(6)
    expect(document.querySelectorAll("[aria-hidden] > span")).toHaveLength(1)
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("fills the slots as digits are typed and reports the complete code once", async () => {
    const { OtpInput } = await import("./otp-input")
    const onComplete = mock()
    const onValueChange = mock()

    const view = await render(
      <OtpInput aria-label="Code" onValueChange={onValueChange} onComplete={onComplete} />,
    )
    await focus()
    await type("48")
    expect(readSlots()).toEqual(["4", "8", "", "", "", ""])
    // The caret waits in the first empty slot.
    expect(getSlots()[2]?.hasAttribute("data-active")).toBe(true)

    await type("482913")
    expect(onValueChange).toHaveBeenLastCalledWith("482913")
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith("482913")

    await view.unmount()
  })

  test("rejects letters in a numeric code", async () => {
    const { OtpInput } = await import("./otp-input")

    const view = await render(<OtpInput aria-label="Code" />)
    await type("4a")

    expect(getInput().value).toBe("4")

    await view.unmount()
  })

  test("takes a pasted code with its space and replaces what was there", async () => {
    const { OtpInput } = await import("./otp-input")
    const onComplete = mock()

    const view = await render(
      <OtpInput aria-label="Code" defaultValue="11" onComplete={onComplete} />,
    )
    const event = await paste("482 913")

    expect(event.defaultPrevented).toBe(true)
    expect(readSlots()).toEqual(["4", "8", "2", "9", "1", "3"])
    expect(onComplete).toHaveBeenCalledWith("482913")

    await view.unmount()
  })

  test("takes a backup code with its dash and keeps its case", async () => {
    const { OtpInput } = await import("./otp-input")

    const view = await render(
      <OtpInput aria-label="Backup code" length={10} characters="alphanumeric" />,
    )
    await paste("aB3xK-9mQ2z")

    expect(getInput().value).toBe("aB3xK9mQ2z")
    expect(getInput().getAttribute("inputmode")).toBe("text")
    expect(getInput().getAttribute("autocapitalize")).toBe("off")
    expect(getSlots()).toHaveLength(10)

    await view.unmount()
  })

  test("starts a new code when a key follows a complete one", async () => {
    const { OtpInput } = await import("./otp-input")

    const view = await render(<OtpInput aria-label="Code" defaultValue="482913" />)
    await type("4829137")

    expect(getInput().value).toBe("7")

    await view.unmount()
  })

  test("moves the caret one slot at a time and selects the character it lands on", async () => {
    const { OtpInput } = await import("./otp-input")

    const view = await render(<OtpInput aria-label="Code" defaultValue="482" />)
    await focus()
    await press(getInput(), "ArrowLeft")

    expect([getInput().selectionStart, getInput().selectionEnd]).toEqual([2, 3])
    expect(getSlots()[2]?.hasAttribute("data-active")).toBe(true)

    await press(getInput(), "Home")
    expect([getInput().selectionStart, getInput().selectionEnd]).toEqual([0, 1])

    await press(getInput(), "End")
    expect([getInput().selectionStart, getInput().selectionEnd]).toEqual([3, 3])

    await view.unmount()
  })

  test("marks the slots invalid, disabled or pending", async () => {
    const { OtpInput } = await import("./otp-input")

    const view = await render(<OtpInput aria-label="Code" aria-invalid />)
    expect(root()?.hasAttribute("data-invalid")).toBe(true)

    await view.rerender(<OtpInput aria-label="Code" disabled />)
    expect(root()?.hasAttribute("data-disabled")).toBe(true)
    expect(getInput().disabled).toBe(true)

    await view.rerender(<OtpInput aria-label="Code" isPending value="482913" />)
    expect(root()?.hasAttribute("data-pending")).toBe(true)
    expect(getInput().readOnly).toBe(true)
    expect(getInput().getAttribute("aria-busy")).toBe("true")
    await paste("111111")
    expect(getInput().value).toBe("482913")

    await view.unmount()
  })
})
