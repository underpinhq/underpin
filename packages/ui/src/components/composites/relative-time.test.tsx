import { describe, expect, test } from "bun:test"
import type { ReactElement } from "react"
import { listAxeViolations, registerDom, render as renderTree } from "../../test-dom"

registerDom()

const INSTANT = "2026-09-20T14:58:20.000Z"
const FULL_DATE = "September 20, 2026 at 2:58 PM"

const STAMPS = [
  { label: "UTC", date: "September 20, 2026", clock: "02:58:20 PM" },
  { label: "GMT+2", date: "September 20, 2026", clock: "04:58:20 PM" },
]

/** Mounts the element under the tooltip provider, which holds the one shared tooltip popup. */
async function render(element: ReactElement) {
  const { TooltipProvider } = await import("../primitives/tooltip")
  // No hover delay, so a test reads the open tooltip without waiting it out.
  return renderTree(<TooltipProvider delay={0}>{element}</TooltipProvider>)
}

interface PageProps {
  /** How many edits the form beside the stamp has taken, each one a render of the page. */
  edits: number
}

function getTime() {
  const time = document.querySelector("time")
  if (!time) throw new Error("No time element")
  return time
}

/** Moves the pointer onto the element, then lets the tooltip open. */
async function hover(element: Element) {
  const { act } = await import("react")

  await act(async () => {
    for (const type of ["pointerenter", "mouseenter", "pointermove", "mousemove"]) {
      element.dispatchEvent(new MouseEvent(type, { bubbles: type.endsWith("move") }))
    }
    await new Promise(resolve => setTimeout(resolve, 0))
  })
}

/** The open tooltip's panel, which the positioner around it shares `data-side` with. */
function findPanel() {
  return document.querySelector("[data-side]:not(.tooltip-positioner)")
}

describe("RelativeTime", () => {
  test("prints the short reading in a time element that names the instant", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={INSTANT} tooltip={FULL_DATE} className="text-ink-muted">
        2 months ago
      </RelativeTime>,
    )

    const time = getTime()
    expect(time.textContent).toBe("2 months ago")
    expect(time.getAttribute("datetime")).toBe(INSTANT)
    expect(time.className).toContain("text-ink-muted")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("takes a Date as well as a string", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={new Date(INSTANT)} tooltip={FULL_DATE}>
        2 months ago
      </RelativeTime>,
    )

    expect(getTime().getAttribute("datetime")).toBe(INSTANT)

    await view.unmount()
  })

  test("opens one line on hover without stamps", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={INSTANT} tooltip={FULL_DATE}>
        2 months ago
      </RelativeTime>,
    )

    expect(findPanel()).toBeNull()
    await hover(getTime())

    expect(findPanel()?.textContent).toBe(FULL_DATE)
    expect(findPanel()?.className).not.toContain("max-w-sm")

    await view.unmount()
  })

  test("treats an empty list of stamps as none", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={INSTANT} tooltip={FULL_DATE} stamps={[]}>
        2 months ago
      </RelativeTime>,
    )

    await hover(getTime())

    expect(findPanel()?.className).not.toContain("max-w-sm")

    await view.unmount()
  })

  test("lists every clock under the line in a wider panel, on the right", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={INSTANT} tooltip="3 hours, 48 minutes ago" stamps={STAMPS}>
        14:58:20
      </RelativeTime>,
    )

    await hover(getTime())

    const panel = findPanel()
    expect(panel?.className).toContain("max-w-sm")
    expect(panel?.getAttribute("data-side")).toBe("right")
    expect(panel?.textContent).toContain("3 hours, 48 minutes ago")
    for (const stamp of STAMPS) {
      expect(panel?.textContent).toContain(stamp.label)
      expect(panel?.textContent).toContain(stamp.clock)
    }

    await view.unmount()
  })

  test("formats both readings itself when the caller passes neither", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={new Date(Date.now() - 2 * 86_400_000)} timeZone="UTC" locale="en-US" />,
    )

    expect(getTime().textContent).toBe("2 days ago")
    await hover(getTime())
    expect(findPanel()?.textContent).toMatch(/^\w+ \d+, \d{4} at \d+:\d{2} [AP]M$/)

    await view.unmount()
  })

  test("abbreviates the built-in reading in the short style", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={new Date(Date.now() - 3 * 3_600_000)} locale="en-US" agoStyle="short" />,
    )

    expect(getTime().textContent).toBe("3 hr. ago")

    await view.unmount()
  })

  test("cuts the built-in reading to its fewest letters in the narrow style", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={new Date(Date.now() + 9 * 3_600_000)} locale="en-US" agoStyle="narrow" />,
    )

    expect(getTime().textContent).toBe("in 9h")

    await view.unmount()
  })

  test("refuses a calendar day, which would read as UTC midnight", async () => {
    const { renderToString } = await import("react-dom/server")
    const { RelativeTime } = await import("./relative-time")

    expect(() => renderToString(<RelativeTime date="2026-09-20" />)).toThrow(/calendar day/)
  })

  test("reads the default tooltip on the clock it is given", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={INSTANT} timeZone="Asia/Tokyo" locale="en-US">
        2 months ago
      </RelativeTime>,
    )

    await hover(getTime())
    expect(findPanel()?.textContent).toBe("September 20, 2026 at 11:58 PM")

    await view.unmount()
  })

  test("a server render prints the full moment, and the browser how long ago", async () => {
    const { renderToString } = await import("react-dom/server")
    const { RelativeTime } = await import("./relative-time")

    // A reading of how long ago made on the server would be frozen at the render's moment.
    const html = renderToString(<RelativeTime date={INSTANT} hourCycle="h23" />)
    expect(html).toContain("September 20, 2026 at 14:58")
    expect(html).not.toContain("ago")

    const view = await render(<RelativeTime date={INSTANT} locale="en-US" />)
    expect(getTime().textContent).toMatch(/ago$/)
    await view.unmount()
  })

  test('reads the calendar day with `reading="date"`, on the server in UTC', async () => {
    const { renderToString } = await import("react-dom/server")
    const { RelativeTime } = await import("./relative-time")
    const lateEvening = "2026-12-03T23:30:00.000Z"

    const html = renderToString(<RelativeTime date={lateEvening} reading="date" />)
    expect(html).toContain("Dec 3, 2026")

    const view = await render(
      <RelativeTime date={lateEvening} reading="date" locale="en-US" timeZone="Europe/Warsaw" />,
    )
    expect(getTime().textContent).toBe("Dec 4, 2026")
    expect(getTime().getAttribute("datetime")).toBe(lateEvening)
    await view.unmount()
  })

  test("reads the clock in the cycle it is given", async () => {
    const { RelativeTime } = await import("./relative-time")

    const view = await render(
      <RelativeTime date={INSTANT} timeZone="UTC" locale="en-US" hourCycle="h23">
        2 months ago
      </RelativeTime>,
    )

    await hover(getTime())
    expect(findPanel()?.textContent).toBe("September 20, 2026 at 14:58")

    await view.unmount()
  })

  test("reads how long ago again as the minutes pass", async () => {
    const { jest } = await import("bun:test")
    const { act } = await import("react")
    const { RelativeTime } = await import("./relative-time")

    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-09-20T15:00:00.000Z"))
    try {
      const view = await render(
        <RelativeTime date={new Date(Date.now() - 2 * 60_000)} locale="en-US" />,
      )
      expect(getTime().textContent).toBe("2 minutes ago")

      await act(async () => {
        jest.advanceTimersByTime(5 * 60_000)
      })
      expect(getTime().textContent).toBe("7 minutes ago")

      await view.unmount()
    } finally {
      jest.useRealTimers()
    }
  })

  test("reads the same between two ticks of the clock, however often the page renders", async () => {
    const { jest } = await import("bun:test")
    const { act } = await import("react")
    const { TooltipProvider } = await import("../primitives/tooltip")
    const { RelativeTime } = await import("./relative-time")

    function Page({ edits }: PageProps) {
      return (
        <TooltipProvider>
          <RelativeTime date="2026-09-20T14:59:50.000Z" locale="en-US" data-edits={edits} />
        </TooltipProvider>
      )
    }

    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-09-20T15:00:20.000Z"))
    try {
      const view = await renderTree(<Page edits={0} />)
      expect(getTime().textContent).toBe("now")

      // A form beside the stamp re-renders the page on every edit, seconds apart, up to 15:01:05.
      for (const edits of [1, 2, 3]) {
        jest.setSystemTime(new Date(Date.now() + 15_000))
        await view.rerender(<Page edits={edits} />)
        expect(getTime().textContent).toBe("now")
      }

      // The page has passed into the next minute, but only the clock's tick moves the reading.
      await act(async () => {
        jest.advanceTimersByTime(40_000)
      })
      expect(getTime().textContent).toBe("1 minute ago")

      jest.setSystemTime(new Date(Date.now() + 30_000))
      await view.rerender(<Page edits={4} />)
      expect(getTime().textContent).toBe("1 minute ago")

      await view.unmount()
    } finally {
      jest.useRealTimers()
    }
  })
})
