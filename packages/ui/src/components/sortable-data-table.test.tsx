import { afterEach, describe, expect, test } from "bun:test"
import { click, listAxeViolations, press, registerDom, render } from "../test-dom"
import type { SortableDataTableProps } from "./sortable-data-table"

registerDom()

/** The views a test mounted, unmounted after it even when it fails part way. */
const mounted: { unmount: () => Promise<void> }[] = []

afterEach(async () => {
  for (const view of mounted.splice(0)) await view.unmount()
})

interface Field {
  id: string
  name: string
  key: string
}

const FIELDS: Field[] = [
  { id: "field_1", name: "Headline", key: "headline" },
  { id: "field_2", name: "Logo", key: "logo" },
  { id: "field_3", name: "Link", key: "link" },
]

/** A name column with the grip and a row link, and a key column. */
async function getColumns() {
  const { createDataTableColumnHelper } = await import("../lib/data-table-state")
  const { DataTableRowLink } = await import("./data-table")
  const { DataTableDragHandle } = await import("./sortable-data-table")
  const { TableCell, TableIdentityCell } = await import("./table")
  const helper = createDataTableColumnHelper<Field>()

  return helper.columns([
    helper.accessor("name", {
      header: "Field",
      cell: ({ getValue }) => (
        <TableIdentityCell
          leading={<DataTableDragHandle />}
          title={<DataTableRowLink>{getValue()}</DataTableRowLink>}
        />
      ),
    }),
    helper.accessor("key", {
      header: "Key",
      meta: { width: "8rem", sortable: true },
      cell: ({ getValue }) => <TableCell>{getValue()}</TableCell>,
    }),
  ])
}

type ExampleProps = Partial<Omit<SortableDataTableProps<Field>, "columns">>

async function renderExample(props: ExampleProps = {}) {
  const { SortableDataTable } = await import("./sortable-data-table")
  const columns = await getColumns()
  const moves: [number, number][] = []

  const view = await render(
    <SortableDataTable
      aria-label="Fields"
      columns={columns}
      data={FIELDS}
      getRowId={field => field.id}
      getRowLabel={field => field.name}
      getRowHref={field => `/fields/${field.id}`}
      noun="field"
      onMove={(from, to) => moves.push([from, to])}
      {...props}
    />,
  )
  mounted.push(view)

  return { moves }
}

/** Puts a finger down on an element and leaves it there, as the start of a drag. */
async function touch(element: Element) {
  const { act } = await import("react")
  const point = new Touch({ identifier: 0, target: element, clientX: 10, clientY: 10 })

  await act(async () => {
    element.dispatchEvent(
      new TouchEvent("touchstart", { bubbles: true, cancelable: true, touches: [point] }),
    )
    await new Promise(resolve => setTimeout(resolve, 20))
  })
}

/**
 * Presses Escape on the document, where a drag in progress listens for it. The drag blocks clicks
 * on the document until 50ms after it ends, so the wait keeps it from eating the next test's.
 */
async function cancelDrag() {
  const { act } = await import("react")

  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape" }))
    await new Promise(resolve => setTimeout(resolve, 60))
  })
}

function findHandle(name: string) {
  return document.querySelector<HTMLElement>(`button[aria-label="Reorder ${name}"]`)
}

describe("SortableDataTable", () => {
  test("keeps the table's head, columns and row links", async () => {
    await renderExample()

    const heads = [...document.querySelectorAll('[role="columnheader"]')]
    expect(heads.map(head => head.textContent)).toEqual(["Field", "Key"])
    expect(document.querySelectorAll('tbody [role="row"]')).toHaveLength(3)
    expect(document.querySelector('a[href="/fields/field_2"]')?.textContent).toBe("Logo")
    expect(await listAxeViolations()).toEqual([])
  })

  test("a grip moves its row one place per arrow key", async () => {
    const { moves } = await renderExample()

    const handle = findHandle("Logo")
    if (!handle) throw new Error("No grip for Logo")
    await press(handle, "ArrowDown")

    expect(moves).toEqual([[1, 2]])
    expect(document.querySelector('[aria-live="assertive"]')?.textContent).toBe(
      "Moved Logo to position 3 of 3.",
    )
  })

  test("a finger on the grip lifts the row at once as a one-row copy, leaving a blank slot", async () => {
    const { moves } = await renderExample()

    const handle = findHandle("Logo")
    if (!handle) throw new Error("No grip for Logo")
    await touch(handle)

    const copy = document.querySelector('[role="list"][aria-label="Logo"]')
    expect(copy?.querySelectorAll('[role="listitem"]')).toHaveLength(1)
    expect(copy?.querySelectorAll('[role="listitem"] > *')).toHaveLength(2)
    expect(copy?.querySelector('[role="columnheader"]')).toBeNull()
    expect(handle.closest('[role="row"]')?.className).toContain("*:invisible")

    await cancelDrag()

    expect(document.querySelector('[role="list"][aria-label="Logo"]')).toBeNull()
    expect(moves).toEqual([])
  })

  test("a finger elsewhere on the row waits for a long press, so a swipe still scrolls", async () => {
    await renderExample()

    const link = document.querySelector('a[href="/fields/field_2"]')
    if (!link) throw new Error("No row link for Logo")
    await touch(link)

    expect(document.querySelector('[role="list"][aria-label="Logo"]')).toBeNull()
    await cancelDrag()
  })

  test("names the lifted copy by the row's id when its label is blank", async () => {
    await renderExample({ getRowLabel: field => (field.id === "field_2" ? "" : field.name) })

    const handle = findHandle("")
    if (!handle) throw new Error("No grip for the blank row")
    await touch(handle)

    expect(document.querySelector('[role="list"][aria-label="field_2"]')).not.toBeNull()
    await cancelDrag()
  })

  test("still sorts by a column's head", async () => {
    const sorts: unknown[] = []
    await renderExample({
      state: {},
      onStateChange: state => sorts.push(state.sort),
    })

    const head = [...document.querySelectorAll<HTMLElement>("th button")].find(
      button => button.textContent === "Key",
    )
    if (!head) throw new Error("No sort button on Key")
    await click(head)

    expect(sorts).toEqual([{ id: "key", desc: false }])
  })

  test("names each grip through the labels", async () => {
    await renderExample({ labels: { reorder: name => `Move ${name}` } })

    expect(document.querySelector('button[aria-label="Move Headline"]')).not.toBeNull()
  })

  test("every grip shows at rest, quieter than under the pointer", async () => {
    await renderExample()

    const className = findHandle("Headline")?.className ?? ""
    expect(className).toContain("opacity-45")
    expect(className).toContain("group-hover/row:opacity-100")
    expect(className).not.toContain("opacity-0")
    expect(className).not.toContain("pointer-coarse:hidden")
  })

  test("leaves a gutter for the grips in the head and the rows", async () => {
    await renderExample()

    expect(document.querySelector('[role="table"]')?.className).toContain(
      "[&_[role=row]>:first-child]:pl-7",
    )
  })

  test("keeps its grips while disabled, and they move nothing", async () => {
    const { moves } = await renderExample({ disabled: true })

    const handle = findHandle("Logo")
    if (!handle) throw new Error("No grip for Logo")
    await press(handle, "ArrowDown")

    expect(moves).toEqual([])
    expect(handle.getAttribute("aria-disabled")).toBe("true")
  })
})

describe("DataTableDragHandle", () => {
  test("draws nothing in a table that does not sort", async () => {
    const { DataTable } = await import("./data-table")
    const columns = await getColumns()

    const view = await render(
      <DataTable
        aria-label="Fields"
        columns={columns}
        data={FIELDS}
        getRowId={field => field.id}
      />,
    )
    mounted.push(view)

    expect(document.querySelector('button[aria-label^="Reorder"]')).toBeNull()
  })
})
