import { afterEach, describe, expect, jest, test } from "bun:test"
import { useState } from "react"
import { listAxeViolations, readDescription, registerDom, render, typeInto } from "../../test-dom"

registerDom()

/** Longer than the pause the counter waits for before it announces the settled count. */
const PAUSE = 1100

function readCounter() {
  const status = document.querySelector("output")
  const counter = status?.parentElement
  return {
    shown: counter?.querySelector("[aria-hidden]")?.textContent,
    tone: counter?.getAttribute("data-tone"),
    announced: status?.textContent,
  }
}

/** Moves the fake clock past the pause, so the counter's timer fires at once. */
async function pause() {
  const { act } = await import("react")
  await act(async () => {
    jest.advanceTimersByTime(PAUSE)
  })
}

async function renderField(initial: string, limit = 10) {
  const { CharacterCounter } = await import("./character-counter")

  function Field() {
    const [value, setValue] = useState(initial)

    return (
      <>
        <input
          aria-label="Title"
          aria-describedby="title-counter"
          value={value}
          onChange={event => setValue(event.target.value)}
        />
        <CharacterCounter id="title-counter" value={value} limit={limit} />
      </>
    )
  }

  const view = await render(<Field />)
  return { view, input: document.querySelector("input") as HTMLInputElement }
}

describe("CharacterCounter", () => {
  // The tests that wait out the pause run on fake timers, which they start themselves.
  afterEach(() => {
    jest.useRealTimers()
  })

  test("counts the value against the limit and describes the field", async () => {
    const { view, input } = await renderField("Figma", 60)

    expect(readCounter()).toEqual({ shown: "5 / 60", tone: "neutral", announced: "" })
    expect(readDescription(input)).toBe("5 / 605 of 60 characters")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("counts UTF-16 units, as maxLength and a schema's max do", async () => {
    const { view } = await renderField("🚀🚀", 60)

    expect(readCounter().shown).toBe("4 / 60")

    await view.unmount()
  })

  test("stays silent below the warning count and on the first render", async () => {
    jest.useFakeTimers()
    const { view, input } = await renderField("abc")

    await typeInto(input, "abcd")
    await typeInto(input, "abcde")
    await pause()
    expect(readCounter().announced).toBe("")

    await view.unmount()

    const warned = await renderField("abcdefghi")
    expect(readCounter()).toEqual({ shown: "9 / 10", tone: "warning", announced: "" })
    await pause()
    expect(readCounter().announced).toBe("")

    await warned.view.unmount()
  })

  test("announces a change of tone at once, and a count only once the typing pauses", async () => {
    jest.useFakeTimers()
    const { view, input } = await renderField("abcdefgh")

    await typeInto(input, "abcdefghi")
    expect(readCounter()).toEqual({
      shown: "9 / 10",
      tone: "warning",
      announced: "1 character left",
    })

    await typeInto(input, "abcdefghijk")
    expect(readCounter()).toMatchObject({
      tone: "danger",
      announced: "1 character over the limit",
    })

    await typeInto(input, "abcdefghijkl")
    await typeInto(input, "abcdefghijklm")
    expect(readCounter().announced).toBe("1 character over the limit")

    await pause()
    expect(readCounter().announced).toBe("3 characters over the limit")

    await typeInto(input, "abc")
    expect(readCounter()).toEqual({ shown: "3 / 10", tone: "neutral", announced: "" })

    await view.unmount()
  })

  test("takes its own warning count, figures and words", async () => {
    const { CharacterCounter } = await import("./character-counter")

    const view = await render(
      <CharacterCounter
        id="counter"
        value="abc"
        limit={10}
        warningAt={4}
        format={value => `#${value}`}
        labels={{ left: (_left, formatted) => `Zostało ${formatted}` }}
      />,
    )
    expect(readCounter()).toMatchObject({ shown: "#3 / #10", tone: "neutral" })

    await view.rerender(
      <CharacterCounter
        id="counter"
        value="abcd"
        limit={10}
        warningAt={4}
        format={value => `#${value}`}
        labels={{ left: (_left, formatted) => `Zostało ${formatted}` }}
      />,
    )
    expect(readCounter()).toEqual({ shown: "#4 / #10", tone: "warning", announced: "Zostało #6" })

    await view.unmount()
  })
})
