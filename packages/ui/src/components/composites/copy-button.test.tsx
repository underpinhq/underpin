import { afterEach, describe, expect, jest, mock, spyOn, test } from "bun:test"
import { act, Suspense, use } from "react"
import { registerDom, render } from "../../test-dom"

registerDom()

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

async function renderButton() {
  const { CopyButton } = await import("./copy-button")
  const onCopy = mock()
  const onCopyError = mock()
  const view = await render(
    <CopyButton value="secret" label="Copy key" onCopy={onCopy} onCopyError={onCopyError} />,
  )

  return { view, onCopy, onCopyError }
}

async function startCopy() {
  const write = Promise.withResolvers<void>()
  const writeText = spyOn(navigator.clipboard, "writeText")
    .mockClear()
    .mockReturnValueOnce(write.promise)
  await act(async () => document.querySelector("button")?.click())
  expect(writeText).toHaveBeenCalledTimes(1)

  return {
    succeed: () => act(async () => write.resolve()),
    fail: () => act(async () => write.reject(new Error("Denied"))),
  }
}

function outcome() {
  return document.querySelector("output")?.textContent
}

async function advance(milliseconds: number) {
  await act(async () => {
    jest.advanceTimersByTime(milliseconds)
  })
}

function expectNoReset() {
  // Flush the immediate task left by act without advancing the reset clock.
  jest.advanceTimersByTime(0)
  expect(jest.getTimerCount()).toBe(0)
}

describe("CopyButton", () => {
  test("keeps the latest success when an earlier write fails late", async () => {
    const { view, onCopy, onCopyError } = await renderButton()

    const first = await startCopy()
    const second = await startCopy()
    await second.succeed()
    await first.fail()

    expect(outcome()).toBe("Copied")
    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(onCopyError).not.toHaveBeenCalled()
    await view.unmount()
  })

  test("ignores an earlier success while the latest write is pending", async () => {
    const { view, onCopy, onCopyError } = await renderButton()

    const first = await startCopy()
    const second = await startCopy()
    await first.succeed()
    expect(outcome()).toBe("")
    expect(onCopy).not.toHaveBeenCalled()

    await second.fail()
    expect(outcome()).toBe("Copy failed")
    expect(document.querySelector('button [aria-hidden="false"]')?.textContent).toBe("Copy failed")
    expect(onCopyError).toHaveBeenCalledTimes(1)
    await view.unmount()
  })

  test("gives the latest of two overlapping successes a full two seconds", async () => {
    jest.useFakeTimers()
    const { view, onCopy } = await renderButton()

    const first = await startCopy()
    const second = await startCopy()
    await first.succeed()
    await advance(100)
    await second.succeed()
    await advance(1999)
    expect(outcome()).toBe("Copied")
    expect(onCopy).toHaveBeenCalledTimes(1)
    await advance(1)
    expect(outcome()).toBe("")
    await view.unmount()
  })

  test.each([
    [1000, 750],
    [2100, 0],
  ] as const)(
    "keeps the original reset deadline when Suspense hides the button for %i ms",
    async (hiddenFor, remaining) => {
      const { CopyButton } = await import("./copy-button")
      jest.useFakeTimers()
      const pending = Promise.withResolvers<void>()
      const onCopy = mock()

      function Content({ suspend }: { suspend: boolean }) {
        if (suspend) use(pending.promise)
        return <CopyButton value="secret" label="Copy key" onCopy={onCopy} />
      }

      function boundary(suspend: boolean) {
        return (
          <Suspense fallback={<span>Loading</span>}>
            <Content suspend={suspend} />
          </Suspense>
        )
      }

      const view = await render(boundary(false))
      const write = await startCopy()
      await write.succeed()
      expect(outcome()).toBe("Copied")

      await advance(250)
      await view.rerender(boundary(true))
      expect(document.body.textContent).toContain("Loading")
      await advance(hiddenFor)
      await act(async () => pending.resolve())
      expect(document.body.textContent).not.toContain("Loading")
      if (remaining > 0) {
        expect(outcome()).toBe("Copied")
        await advance(remaining - 1)
        expect(outcome()).toBe("Copied")
        await advance(1)
      }
      expect(outcome()).toBe("")
      expect(onCopy).toHaveBeenCalledTimes(1)
      await view.unmount()
      expectNoReset()
    },
  )

  test("cancels the previous reset on retry and the next reset on unmount", async () => {
    jest.useFakeTimers()
    const { view, onCopy, onCopyError } = await renderButton()

    const first = await startCopy()
    await first.fail()
    expect(outcome()).toBe("Copy failed")
    await advance(100)
    const second = await startCopy()
    await second.succeed()
    await advance(1900)
    expect(outcome()).toBe("Copied")
    expect(onCopyError).toHaveBeenCalledTimes(1)
    expect(onCopy).toHaveBeenCalledTimes(1)
    await view.unmount()
    expectNoReset()
  })

  test("skips callbacks and resets when a write finishes after unmount", async () => {
    jest.useFakeTimers()
    const { view, onCopy, onCopyError } = await renderButton()

    const first = await startCopy()
    await view.unmount()
    await first.succeed()
    expect(onCopy).not.toHaveBeenCalled()
    expect(onCopyError).not.toHaveBeenCalled()
    expectNoReset()
  })
})

describe("CopyInput", () => {
  test("selects the field for a current failure only", async () => {
    const { CopyInput } = await import("./copy-input")
    const onCopied = mock()
    const view = await render(<CopyInput value="secret" onCopied={onCopied} />)
    const input = document.querySelector("input")
    if (!input) throw new Error("Missing copy field")

    const first = await startCopy()
    const second = await startCopy()
    await second.succeed()
    await first.fail()
    expect(document.activeElement === input).toBe(false)
    expect(onCopied).toHaveBeenCalledTimes(1)

    const retry = await startCopy()
    await retry.fail()
    expect(document.activeElement === input).toBe(true)
    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe(input.value.length)
    expect(onCopied).toHaveBeenCalledTimes(1)
    await view.unmount()
  })
})
