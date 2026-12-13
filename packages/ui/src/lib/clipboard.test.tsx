import { afterEach, expect, jest, mock, spyOn, test } from "bun:test"
import { act } from "react"
import { registerDom, render } from "../test-dom"
import { useClipboard } from "./clipboard"

registerDom()

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

test("useClipboard handles a synchronous refusal and resets after the requested timeout", async () => {
  jest.useFakeTimers()
  const writeText = spyOn(navigator.clipboard, "writeText").mockImplementation(() => {
    throw new Error("Denied")
  })
  const onCopyError = mock()

  function CustomCopy() {
    const { copy, status } = useClipboard({ timeout: 500, onCopyError })
    return (
      <button type="button" onClick={() => void copy("share link")}>
        {status}
      </button>
    )
  }

  const view = await render(<CustomCopy />)
  const button = document.querySelector("button")
  expect(button?.textContent).toBe("idle")
  await act(async () => button?.click())
  expect(writeText).toHaveBeenCalledWith("share link")
  expect(onCopyError).toHaveBeenCalledTimes(1)
  await act(async () => {
    jest.advanceTimersByTime(499)
  })
  expect(button?.textContent).toBe("failed")
  await act(async () => {
    jest.advanceTimersByTime(1)
  })
  expect(button?.textContent).toBe("idle")
  await view.unmount()
})
