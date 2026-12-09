import { describe, expect, mock, test } from "bun:test"
import { type ComponentProps, useState } from "react"
import type { CommandMenuGroup } from "../lib/command-menu"
import { click, listAxeViolations, press, registerDom, render } from "../test-dom"
import type { CommandMenuProps } from "./command-menu"

registerDom()

/** Types into a React-controlled input: the native setter, then the event React listens for. */
async function typeInto(input: HTMLInputElement, value: string) {
  const { act } = await import("react")
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")

  await act(async () => {
    descriptor?.set?.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

const GROUPS: CommandMenuGroup[] = [
  {
    id: "navigate",
    label: "Navigate",
    items: [
      { id: "tools", label: "Go to tools", href: "/tools", shortcut: "mod+1" },
      { id: "categories", label: "Go to categories", href: "/categories" },
    ],
  },
  {
    id: "actions",
    label: "Actions",
    items: [{ id: "theme", label: "Toggle theme", keywords: ["dark"] }],
  },
]

function getInput() {
  const input = document.querySelector<HTMLInputElement>('[role="dialog"] input')
  if (!input) throw new Error("The menu is not open")
  return input
}

function readRows() {
  return [...document.querySelectorAll('[role="option"]')].map(row => row.textContent)
}

function readHighlighted() {
  return document.querySelector('[role="option"][data-highlighted]')?.textContent
}

interface MenuProps extends Partial<CommandMenuProps> {
  initialOpen?: boolean
}

async function renderMenu({ initialOpen = true, ...props }: MenuProps = {}) {
  const { CommandMenu } = await import("./command-menu")
  const changes: boolean[] = []

  function Menu() {
    const [open, setOpen] = useState(initialOpen)

    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Search
        </button>
        <CommandMenu
          open={open}
          groups={GROUPS}
          onOpenChange={next => {
            changes.push(next)
            setOpen(next)
          }}
          {...props}
        />
      </>
    )
  }

  const view = await render(<Menu />)
  return { view, changes }
}

describe("CommandMenu", () => {
  test("lists the groups under their headings with the first row highlighted", async () => {
    const { view } = await renderMenu()

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog?.getAttribute("aria-label")).toBe("Search or jump to…")
    expect(getInput().getAttribute("placeholder")).toBe("Search or jump to…")
    const groups = [...document.querySelectorAll('[role="group"]')]
    const headings = groups.map(
      group => document.getElementById(group.getAttribute("aria-labelledby") ?? "")?.textContent,
    )
    expect(headings).toEqual(["Navigate", "Actions"])
    expect(readRows()).toHaveLength(3)
    expect(readHighlighted()).toStartWith("Go to tools")
    expect(document.querySelector('[role="option"] [data-shortcut="mod+1"]')).not.toBeNull()
    expect(document.querySelector('[role="option"]')?.getAttribute("href")).toBe("/tools")
    expect(
      [...document.querySelectorAll<HTMLElement>('[role="option"]')].map(row => row.tabIndex),
    ).toEqual([-1, -1, -1])
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("filters by the query and keywords, and says when nothing matches", async () => {
    const { view } = await renderMenu()

    await typeInto(getInput(), "dark")
    expect(readRows()).toEqual(["Toggle theme"])
    expect(readHighlighted()).toBe("Toggle theme")

    await typeInto(getInput(), "billing")
    expect(readRows()).toEqual([])
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("No results found.")

    await view.unmount()
  })

  test("runs a row's action on Enter and closes", async () => {
    const onSelect = mock(() => {})
    const groups: CommandMenuGroup[] = [
      { id: "actions", items: [{ id: "theme", label: "Toggle theme", onSelect }] },
    ]
    const { view, changes } = await renderMenu({ groups })

    await press(getInput(), "Enter")
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(changes).toEqual([false])

    await view.unmount()
  })

  test("moves the highlight with the arrows and opens a link through the caller's element", async () => {
    const clicked: string[] = []

    function RouterLink({ href, onClick, ...props }: ComponentProps<"a">) {
      return (
        <a
          data-router=""
          href={href}
          {...props}
          onClick={event => {
            event.preventDefault()
            clicked.push(href ?? "")
            onClick?.(event)
          }}
        />
      )
    }

    const { view, changes } = await renderMenu({ renderLink: <RouterLink /> })

    await press(getInput(), "ArrowDown")
    expect(readHighlighted()).toBe("Go to categories")
    expect(document.querySelectorAll('[role="option"][data-router]')).toHaveLength(2)

    await press(getInput(), "Enter")
    expect(clicked).toEqual(["/categories"])
    expect(changes).toEqual([false])

    await view.unmount()
  })

  test("shows async results after the matches, and the loading state while they arrive", async () => {
    const queries: string[] = []
    const { view } = await renderMenu({
      groups: [],
      query: "fig",
      loading: true,
      onQueryChange: query => queries.push(query),
    })

    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Searching…")
    expect(document.querySelector('[role="listbox"]')?.getAttribute("aria-busy")).toBe("true")

    await typeInto(getInput(), "figm")
    expect(queries).toEqual(["figm"])

    await view.unmount()

    const results: CommandMenuGroup[] = [
      { id: "tools", label: "Tools", items: [{ id: "figma", label: "Figma", hint: "figma.com" }] },
    ]
    const loaded = await renderMenu({ query: "fig", results })
    expect(readRows()).toEqual(["Figmafigma.com"])
    expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain("Searching…")

    await loaded.view.unmount()
  })

  test("opens from mod+k and closes from its close button", async () => {
    const { view, changes } = await renderMenu({ initialOpen: false })

    const { act } = await import("react")
    await act(async () => {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }),
      )
    })
    expect(changes).toEqual([true])
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()

    await click(document.querySelector<HTMLElement>('[aria-label="Close"]') as HTMLElement)
    expect(changes).toEqual([true, false])

    await view.unmount()
  })

  test("opens from a chord in a field, and from a single key only outside one", async () => {
    const { act } = await import("react")

    function pressKey(target: Element, init: KeyboardEventInit) {
      return act(async () => {
        target.dispatchEvent(
          new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
        )
      })
    }

    const chord = await renderMenu({ initialOpen: false })
    const field = document.createElement("input")
    document.body.append(field)

    await pressKey(field, { key: "k", ctrlKey: true })
    expect(chord.changes).toEqual([true])
    await chord.view.unmount()

    const single = await renderMenu({ initialOpen: false, shortcut: "/" })
    await pressKey(field, { key: "/" })
    expect(single.changes).toEqual([])
    await pressKey(document.body, { key: "/" })
    expect(single.changes).toEqual([true])

    field.remove()
    await single.view.unmount()
  })
})
