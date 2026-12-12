import { afterEach, describe, expect, jest, mock, spyOn, test } from "bun:test"
import { act } from "react"
import { registerDom, render } from "../test-dom"

registerDom()

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

function deferWrites() {
  const first = Promise.withResolvers<void>()
  const second = Promise.withResolvers<void>()
  const writeText = spyOn(navigator.clipboard, "writeText")
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
  return { first, second, writeText }
}

async function renderButton() {
  const { CopyButton } = await import("./copy-button")
  const onCopy = mock()
  const onCopyError = mock()
  const view = await render(
    <CopyButton value="secret" label="Copy key" onCopy={onCopy} onCopyError={onCopyError} />,
  )

  return { view, onCopy, onCopyError }
}

async function copy() {
  await act(async () => document.querySelector("button")?.click())
}

function outcome() {
  return document.querySelector("output")?.textContent
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms)
  })
}

function expectNoReset() {
  // Flush the immediate task left by act without advancing the reset clock.
  jest.advanceTimersByTime(0)
  expect(jest.getTimerCount()).toBe(0)
}

describe("CopyButton", () => {
  test("keeps the latest success when an earlier write fails late", async () => {
    const { first, second } = deferWrites()
    const { view, onCopy, onCopyError } = await renderButton()

    await copy()
    await copy()
    await act(async () => second.resolve())
    await act(async () => first.reject(new Error("Denied")))

    expect(outcome()).toBe("Copied")
    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(onCopyError).not.toHaveBeenCalled()
    await view.unmount()
  })

  test("ignores an earlier success while the latest write is pending", async () => {
    const { first, second } = deferWrites()
    const { view, onCopy, onCopyError } = await renderButton()

    await copy()
    await copy()
    await act(async () => first.resolve())
    expect(outcome()).toBe("")
    expect(onCopy).not.toHaveBeenCalled()

    await act(async () => second.reject(new Error("Denied")))
    expect(outcome()).toBe("Copy failed")
    expect(document.querySelector('button [aria-hidden="false"]')?.textContent).toBe("Copy failed")
    expect(onCopyError).toHaveBeenCalledTimes(1)
    await view.unmount()
  })

  test("gives the latest of two overlapping successes a full two seconds", async () => {
    jest.useFakeTimers()
    const { first, second } = deferWrites()
    const { view, onCopy } = await renderButton()

    await copy()
    await copy()
    await act(async () => first.resolve())
    await advance(100)
    await act(async () => second.resolve())
    await advance(1999)
    expect(outcome()).toBe("Copied")
    expect(onCopy).toHaveBeenCalledTimes(1)
    await advance(1)
    expect(outcome()).toBe("")
    await view.unmount()
  })

  test("cancels the previous reset on retry and the next reset on unmount", async () => {
    jest.useFakeTimers()
    const { first, second } = deferWrites()
    const { view, onCopy, onCopyError } = await renderButton()

    await copy()
    await act(async () => first.reject(new Error("Denied")))
    expect(outcome()).toBe("Copy failed")
    await advance(100)
    await copy()
    await act(async () => second.resolve())
    await advance(1900)
    expect(outcome()).toBe("Copied")
    expect(onCopyError).toHaveBeenCalledTimes(1)
    expect(onCopy).toHaveBeenCalledTimes(1)
    await view.unmount()
    expectNoReset()
  })

  test("skips callbacks and resets when a write finishes after unmount", async () => {
    jest.useFakeTimers()
    const { first } = deferWrites()
    const { view, onCopy, onCopyError } = await renderButton()

    await copy()
    await view.unmount()
    await act(async () => first.resolve())
    expect(onCopy).not.toHaveBeenCalled()
    expect(onCopyError).not.toHaveBeenCalled()
    expectNoReset()
  })
})

describe("CopyInput", () => {
  test("selects the field for a current failure only", async () => {
    const { CopyInput } = await import("./copy-input")
    const { first, second, writeText } = deferWrites()
    const onCopied = mock()
    const view = await render(<CopyInput value="secret" onCopied={onCopied} />)
    const input = document.querySelector("input")
    if (!input) throw new Error("Missing copy field")

    await copy()
    await copy()
    await act(async () => second.resolve())
    await act(async () => first.reject(new Error("Denied")))
    expect(document.activeElement === input).toBe(false)
    expect(onCopied).toHaveBeenCalledTimes(1)

    writeText.mockRejectedValueOnce(new Error("Denied"))
    await copy()
    expect(document.activeElement === input).toBe(true)
    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe(input.value.length)
    expect(onCopied).toHaveBeenCalledTimes(1)
    await view.unmount()
  })
})
