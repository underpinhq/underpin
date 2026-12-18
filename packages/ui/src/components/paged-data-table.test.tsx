import { afterEach, describe, expect, mock, test } from "bun:test"
import type { DataTableChangeOptions } from "../lib/data-table-types"
import { click, listAxeViolations, registerDom, render } from "../test-dom"
import type {
  PagedDataTableProps,
  PagedDataTableQuery,
  UseDataTableCountLabelOptions,
} from "./paged-data-table"

registerDom()

const mounted: { unmount: () => Promise<void> }[] = []

afterEach(async () => {
  for (const view of mounted.splice(0)) await view.unmount()
})

interface Account {
  id: string
  name: string
}

const ACCOUNTS: Account[] = [
  { id: "user_1", name: "Ada" },
  { id: "user_2", name: "Grace" },
]

type View = "all" | "staff" | "archived"

/** A query that has its page, which a test overrides part of. */
function createQuery(query: Partial<PagedDataTableQuery<Account>> = {}) {
  return {
    data: { items: ACCOUNTS, total: 60 },
    error: null,
    isPending: false,
    isPlaceholderData: false,
    refetch: mock(() => {}),
    ...query,
  }
}

type ExampleProps = Partial<PagedDataTableProps<Account, View>>

async function renderExample(props: ExampleProps = {}) {
  const { createDataTableColumnHelper } = await import("../lib/data-table-state")
  const { createDataTableSearch } = await import("../lib/data-table-search")
  const { PagedDataTable } = await import("./paged-data-table")
  const { TableCell } = await import("./table")
  const helper = createDataTableColumnHelper<Account>()
  const columns = helper.columns([
    helper.accessor("name", {
      header: "Name",
      cell: ({ getValue }) => <TableCell>{getValue()}</TableCell>,
    }),
  ])
  const onSearchChange = mock(
    (_search: Record<string, unknown>, _options: DataTableChangeOptions) => {},
  )

  const view = await render(
    <PagedDataTable<Account, View>
      aria-label="Accounts"
      columns={columns}
      getRowId={account => account.id}
      table={createDataTableSearch({ perPage: 25 })}
      search={{}}
      query={createQuery()}
      empty={{ icon: <svg />, title: "No accounts yet" }}
      onSearchChange={onSearchChange}
      {...props}
    />,
  )
  mounted.push(view)

  return { onSearchChange }
}

function getButton(name: string) {
  const button = [...document.querySelectorAll("button")].find(
    element => element.textContent?.trim() === name,
  )
  if (!button) throw new Error(`No button named ${name}`)
  return button
}

function getTab(name: string) {
  const tab = [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find(element =>
    element.textContent?.startsWith(name),
  )
  if (!tab) throw new Error(`No tab named ${name}`)
  return tab
}

function readMessage() {
  return document.querySelector("tbody")?.textContent ?? ""
}

const VIEWS = {
  param: "status",
  label: "Account views",
  options: [
    { value: "all", label: "All" },
    { value: "staff", label: "Staff", tone: "danger" },
    { value: "archived", label: "Archived", empty: { title: "Nothing archived" } },
  ],
  counts: { all: 1204, staff: 2, archived: 0 },
} as const

const QUEUE_VIEWS = {
  ...VIEWS,
  options: [VIEWS.options[0], { ...VIEWS.options[2], hideEmpty: true }],
}

describe("PagedDataTable", () => {
  test("offers the search's page sizes in its footer, and a new size goes back to page 1", async () => {
    const { createDataTableSearch } = await import("../lib/data-table-search")
    const { onSearchChange } = await renderExample({
      table: createDataTableSearch({ perPageOptions: [10, 25, 50, 100], perPage: 25 }),
      search: { page: 2 },
    })

    expect(document.body.textContent).toContain("Per page")
    const trigger = document.querySelector<HTMLElement>('[aria-labelledby][role="combobox"]')
    if (!trigger) throw new Error("No per-page select")
    await click(trigger)

    const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
      element => element.textContent?.trim() === "50",
    )
    if (!option) throw new Error("No option for 50")
    await click(option)

    expect(onSearchChange.mock.lastCall).toEqual([
      { page: undefined, perPage: 50, sort: undefined, order: undefined, query: undefined },
      { replace: false },
    ])
  })

  test("leaves the per-page select out when the search offers no page sizes", async () => {
    await renderExample()

    expect(document.body.textContent).not.toContain("Per page")
  })

  test("draws the query's rows and the paged footer from its total", async () => {
    await renderExample({ format: value => `#${value}` })

    expect([...document.querySelectorAll("tbody > tr")].map(row => row.textContent)).toEqual([
      "Ada",
      "Grace",
    ])
    expect(document.body.textContent).toContain("of #60")
    expect(await listAxeViolations()).toEqual([])
  })

  test("draws skeleton rows on a first load and dims the old rows on placeholder data", async () => {
    await renderExample({ query: createQuery({ data: undefined, isPending: true }) })
    expect(document.querySelector('[role="table"]')?.getAttribute("aria-busy")).toBe("true")
    expect(readMessage()).not.toContain("No accounts yet")
  })

  test("shows the error with a retry that refetches", async () => {
    const query = createQuery({ data: undefined, error: new Error("Down") })
    await renderExample({ query, error: { description: "The server is down." } })

    expect(readMessage()).toContain("Couldn’t load this data")
    expect(readMessage()).toContain("The server is down.")
    await click(getButton("Try again"))
    expect(query.refetch).toHaveBeenCalledTimes(1)
  })

  test("says the table is empty when nothing narrows it", async () => {
    await renderExample({ query: createQuery({ data: { items: [], total: 0 } }) })
    expect(readMessage()).toContain("No accounts yet")
  })

  test("says a search matches nothing, with the hint, and clears it back to page 1", async () => {
    const { onSearchChange } = await renderExample({
      search: { query: "zed", page: 3, sort: "name" },
      query: createQuery({ data: { items: [], total: 0 } }),
      filtered: { title: "No account matches", hint: "Try a name or an email." },
    })

    expect(readMessage()).toContain("No account matches")
    expect(readMessage()).toContain("Try a name or an email.")
    await click(getButton("Clear filters"))
    expect(onSearchChange).toHaveBeenCalledWith(
      { page: undefined, perPage: undefined, sort: "name", order: undefined, query: undefined },
      { replace: false },
    )
  })

  test("treats a view with no empty message as a filter, and clears it to the first view", async () => {
    const { onSearchChange } = await renderExample({
      search: { status: "staff" },
      query: createQuery({ data: { items: [], total: 0 } }),
      views: VIEWS,
      filtered: { title: "No account matches", hint: "Unused", clearLabel: "Show all" },
    })

    expect(readMessage()).toContain("No account matches")
    expect(readMessage()).not.toContain("Unused")
    await click(getButton("Show all"))
    expect(onSearchChange.mock.calls[0]?.[0]).toMatchObject({ status: undefined, query: undefined })
  })

  test("treats a view that narrows as a filter, even with an empty message of its own", async () => {
    const { onSearchChange } = await renderExample({
      search: { status: "archived" },
      query: createQuery({ data: { items: [], total: 0 } }),
      views: {
        ...VIEWS,
        options: [VIEWS.options[0], { ...VIEWS.options[2], narrows: true }],
      },
    })

    expect(readMessage()).toContain("Nothing matches")
    await click(getButton("Clear filters"))
    expect(onSearchChange.mock.calls[0]?.[0]).toMatchObject({ status: undefined })
  })

  test("keeps a view that does not narrow when it clears a search", async () => {
    const { onSearchChange } = await renderExample({
      search: { status: "staff", query: "zed" },
      query: createQuery({ data: { items: [], total: 0 } }),
      views: {
        ...VIEWS,
        options: [VIEWS.options[0], { ...VIEWS.options[1], narrows: false }],
      },
    })

    await click(getButton("Clear filters"))
    const written = onSearchChange.mock.calls[0]?.[0] ?? {}
    expect(written).toMatchObject({ query: undefined })
    expect("status" in written).toBe(false)
  })

  test("says a view that does not narrow is empty, with no empty message of its own", async () => {
    await renderExample({
      search: { status: "staff" },
      query: createQuery({ data: { items: [], total: 0 } }),
      views: {
        ...VIEWS,
        options: [VIEWS.options[0], { ...VIEWS.options[1], narrows: false }],
      },
    })

    expect(readMessage()).toContain("No accounts yet")
  })

  test("says a view with its own empty message is empty, keeping the table's glyph", async () => {
    await renderExample({
      search: { status: "archived" },
      query: createQuery({ data: { items: [], total: 0 } }),
      views: VIEWS,
    })

    expect(readMessage()).toContain("Nothing archived")
    expect(document.querySelector("tbody svg")).not.toBeNull()
  })

  test("draws the views with their counts, and a new view goes back to page 1", async () => {
    const { onSearchChange } = await renderExample({
      search: { page: 2 },
      views: VIEWS,
      format: value => `#${value}`,
    })

    expect(getTab("All").getAttribute("aria-selected")).toBe("true")
    expect(getTab("All").textContent).toBe("All#1204")
    await click(getTab("Staff"))
    expect(onSearchChange.mock.calls[0]?.[0]).toMatchObject({ page: undefined, status: "staff" })
  })

  test.each([
    { counts: { archived: 3 }, shown: true },
    { counts: { archived: 0 }, shown: false },
    { counts: {}, shown: false },
    { counts: undefined, shown: false },
  ])(
    "draws a view that hides when empty only with a count above 0: $counts",
    async ({ counts, shown }) => {
      await renderExample({
        views: { ...QUEUE_VIEWS, counts },
      })

      const names = [...document.querySelectorAll('[role="tab"]')].map(tab => tab.textContent)
      expect(names.some(name => name?.startsWith("Archived"))).toBe(shown)
    },
  )

  test("keeps a view that hides when empty while it is selected", async () => {
    await renderExample({
      search: { status: "archived" },
      query: createQuery({ data: { items: [], total: 0 } }),
      views: { ...QUEUE_VIEWS, counts: { all: 4, archived: 0 } },
    })

    expect(getTab("Archived").getAttribute("aria-selected")).toBe("true")
  })

  test("reads an unknown view as the first", async () => {
    await renderExample({ search: { status: "gone" }, views: VIEWS })
    expect(getTab("All").getAttribute("aria-selected")).toBe("true")
  })

  test("writes the first view as no param", async () => {
    const { onSearchChange } = await renderExample({ search: { status: "staff" }, views: VIEWS })

    await click(getTab("All"))
    expect(onSearchChange.mock.calls[0]?.[0]).toMatchObject({ status: undefined })
    expect("status" in (onSearchChange.mock.calls[0]?.[0] ?? {})).toBe(true)
  })

  test("clears a param with the table's own clear value, as nuqs needs", async () => {
    const { createDataTableSearch } = await import("../lib/data-table-search")
    const { onSearchChange } = await renderExample({
      table: createDataTableSearch({ keys: { query: "q" }, clearValue: null }),
      search: { q: "zed", status: "staff" },
      query: createQuery({ data: { items: [], total: 0 } }),
      views: VIEWS,
    })

    await click(getButton("Clear filters"))
    expect(onSearchChange.mock.calls[0]?.[0]).toMatchObject({ q: null, page: null, status: null })
  })

  test("clears the table's filters", async () => {
    const { createDataTableSearch } = await import("../lib/data-table-search")
    const { onSearchChange } = await renderExample({
      table: createDataTableSearch({
        readFilters: search => ({ plan: typeof search.plan === "string" ? [search.plan] : [] }),
        writeFilters: filters => ({ plan: filters.plan?.[0] }),
      }),
      search: { plan: "pro" },
      query: createQuery({ data: { items: [], total: 0 } }),
    })

    expect(readMessage()).toContain("Nothing matches")
    await click(getButton("Clear filters"))
    expect(onSearchChange.mock.calls[0]?.[0]).toMatchObject({ plan: undefined })
  })

  test("leaves its tabs to the header but still reads the view for its messages", async () => {
    await renderExample({
      search: { status: "archived" },
      query: createQuery({ data: { items: [], total: 0 } }),
      views: VIEWS,
      tabs: "header",
    })

    expect(document.querySelector("[role=tab]")).toBeNull()
    expect(readMessage()).toContain("Nothing archived")
  })
})

describe("usePagedDataTableView", () => {
  async function createView(search: Record<string, unknown>) {
    const { createDataTableSearch } = await import("../lib/data-table-search")
    const { usePagedDataTableView } = await import("./paged-data-table")
    const onSearchChange = mock(
      (_search: Record<string, unknown>, _options: DataTableChangeOptions) => {},
    )
    const result = usePagedDataTableView<View>({
      table: createDataTableSearch({ perPage: 25 }),
      search,
      onSearchChange,
      views: VIEWS,
    })

    return { ...result, onSearchChange }
  }

  test("reads the view the param names, and whether it narrows the first", async () => {
    const staff = await createView({ status: "staff" })
    expect(staff.view?.value).toBe("staff")
    expect(staff.narrows).toBe(true)

    const archived = await createView({ status: "archived" })
    expect(archived.narrows).toBe(false)
  })

  test("reads a missing or unknown view as the first, which never narrows", async () => {
    const { view, narrows } = await createView({ status: "gone" })
    expect(view?.value).toBe("all")
    expect(narrows).toBe(false)
  })

  test("writes the first view as no param", async () => {
    const { writeView } = await createView({ status: "staff" })
    expect(writeView()).toEqual({ status: undefined })
    expect(writeView("all")).toEqual({ status: undefined })
    expect(writeView("archived")).toEqual({ status: "archived" })
  })

  test("changes the view as a history entry and goes back to page 1", async () => {
    const { changeView, onSearchChange } = await createView({ page: 3 })

    changeView("staff")
    expect(onSearchChange.mock.calls[0]?.[0]).toMatchObject({ page: undefined, status: "staff" })
    expect(onSearchChange.mock.calls[0]?.[1]).toEqual({ replace: false })
  })
})

describe("PagedDataTableTabs", () => {
  test("draws the views with their counts and changes the view back to page 1", async () => {
    const { createDataTableSearch } = await import("../lib/data-table-search")
    const { PagedDataTableTabs } = await import("./paged-data-table")
    const onSearchChange = mock(
      (_search: Record<string, unknown>, _options: DataTableChangeOptions) => {},
    )

    const view = await render(
      <PagedDataTableTabs<View>
        table={createDataTableSearch({ perPage: 25 })}
        search={{ page: 2, status: "staff" }}
        views={VIEWS}
        format={value => `#${value}`}
        onSearchChange={onSearchChange}
      />,
    )
    mounted.push(view)

    expect(getTab("Staff").getAttribute("aria-selected")).toBe("true")
    expect(getTab("All").textContent).toBe("All#1204")
    await click(getTab("Archived"))
    expect(onSearchChange.mock.calls[0]?.[0]).toMatchObject({ page: undefined, status: "archived" })
  })
})

describe("useDataTableCountLabel", () => {
  const data = { total: 25, counts: { all: 35, active: 25, staff: 14 } }
  const result = { data, isPlaceholderData: false }
  const placeholder = { data, isPlaceholderData: true }

  type CountOptions = UseDataTableCountLabelOptions<{ total: number; counts: { all: number } }>

  async function renderCount(initial: Partial<CountOptions> = {}) {
    const { createDataTableSearch } = await import("../lib/data-table-search")
    const { useDataTableCountLabel } = await import("./paged-data-table")
    const table = createDataTableSearch({
      keys: { query: "q" },
      readFilters: search => ({ plan: typeof search.plan === "string" ? [search.plan] : [] }),
    })

    function Count(props: CountOptions) {
      return useDataTableCountLabel(props)
    }

    const props: CountOptions = {
      table,
      scope: ["accounts", "west"],
      search: {},
      query: result,
      getCount: count => count.counts.all,
      ...initial,
    }
    const view = await render(<Count {...props} />)
    mounted.push(view)

    return async (next: Partial<CountOptions>) => {
      await view.rerender(<Count {...props} {...next} />)
      return document.body.textContent
    }
  }

  function createCountQuery(all: number, dataUpdatedAt: number) {
    return { data: { total: all, counts: { all } }, isPlaceholderData: false, dataUpdatedAt }
  }

  test("keeps a selected overall total across pages and hides an undefined count", async () => {
    const { createDataTableSearch } = await import("../lib/data-table-search")
    const { useDataTableCountLabel } = await import("./paged-data-table")
    const table = createDataTableSearch()
    function Count({ query = createQuery(), page = 1, hide = false }) {
      return useDataTableCountLabel({
        table,
        scope: ["accounts"],
        search: { page },
        query,
        getCount: data => (hide ? undefined : data.total),
      })
    }

    const view = await render(<Count />)
    mounted.push(view)
    await view.rerender(<Count page={2} query={createQuery({ isPlaceholderData: true })} />)
    expect(document.body.textContent).toBe("60")
    await view.rerender(<Count hide />)
    expect(document.body.textContent).toBe("")
    await view.rerender(<Count query={createQuery({ data: undefined })} />)
    expect(document.body.textContent).toBe("")
  })

  test("reads flat counts from a separate query and respects scope and timestamps", async () => {
    const { createDataTableSearch } = await import("../lib/data-table-search")
    const { useDataTableCountLabel } = await import("./paged-data-table")
    const table = createDataTableSearch()
    const counts = { data: { all: 0, staff: 0 }, dataUpdatedAt: 200, isPlaceholderData: false }
    function Count({ query = counts, workspace = "west" }) {
      return useDataTableCountLabel({
        table,
        scope: ["accounts", workspace],
        search: { query: "ada" },
        query,
        getCount: data => data.all,
      })
    }

    const view = await render(<Count />)
    mounted.push(view)
    expect(document.body.textContent).toBe("0 matches")
    const older = { data: { all: 2, staff: 1 }, dataUpdatedAt: 100, isPlaceholderData: false }
    await view.rerender(<Count query={older} />)
    expect(document.body.textContent).toBe("0 matches")
    await view.rerender(<Count workspace="east" query={{ ...counts, isPlaceholderData: true }} />)
    expect(document.body.textContent).toBe("")
  })

  test("keeps the overall count across overlapping views, pages and sorts until fresh data arrives", async () => {
    const update = await renderCount()
    expect(document.body.textContent).toBe("35")
    for (const search of [{ view: "staff" }, { page: 2 }, { sort: "name", order: "desc" }]) {
      expect(await update({ search, query: placeholder })).toBe("35")
    }
    const empty = { data: { total: 0, counts: { all: 0 } }, isPlaceholderData: false }
    expect(await update({ query: empty })).toBe("0")
    expect(await update({ query: { ...empty, isPlaceholderData: true } })).toBe("0")
    expect(await update({ query: placeholder })).toBe("")
  })

  test("keeps the refreshed count when returning to an older cached page", async () => {
    const first = createCountQuery(27, 100)
    const update = await renderCount({ query: first })
    expect(await update({ search: { page: 2 }, query: createCountQuery(26, 200) })).toBe("26")
    expect(await update({ query: first })).toBe("26")
    expect(await update({ query: createCountQuery(28, 300) })).toBe("28")
    expect(
      await update({
        query: { ...first, dataUpdatedAt: undefined, data: { total: 3, counts: { all: 3 } } },
      }),
    ).toBe("3")
    expect(await update({ query: first })).toBe("27")
  })

  test("keeps the latest timestamp even when the count stays at zero", async () => {
    const update = await renderCount({ query: createCountQuery(0, 100) })
    expect(await update({ query: createCountQuery(0, 300) })).toBe("0")
    const older = createCountQuery(1, 200)
    for (const search of [{ view: "staff" }, { sort: "name", order: "desc" }]) {
      expect(await update({ search, query: older })).toBe("0")
    }
    expect(await update({ query: { ...older, isPlaceholderData: true } })).toBe("")
    expect(await update({ query: { ...createCountQuery(0, 0), isPlaceholderData: true } })).toBe(
      "0",
    )
    expect(await update({ query: result })).toBe("35")
  })

  test("compares timestamps only within the same scope, search and filters", async () => {
    const update = await renderCount({ query: createCountQuery(27, 500) })
    const search = { q: "ada", plan: "pro" }
    expect(await update({ search, query: createCountQuery(2, 400) })).toBe("2 matches")
    expect(await update({ search, query: createCountQuery(4, 300) })).toBe("2 matches")
    expect(await update({ search: { q: "ada" }, query: createCountQuery(3, 300) })).toBe(
      "3 matches",
    )
    expect(await update({ query: createCountQuery(26, 200) })).toBe("26")
    expect(await update({ scope: ["accounts", "east"], query: createCountQuery(5, 100) })).toBe("5")
  })

  test("keeps matches only for the same search and filters", async () => {
    const search = { q: "ada", plan: "pro" }
    const update = await renderCount({ search })
    expect(await update({ search: { ...search, page: 2 }, query: placeholder })).toBe("35 matches")
    for (const next of [
      { q: "grace", plan: "pro" },
      { plan: "pro" },
      { q: "ada", plan: "free" },
      { q: "ada" },
      {},
    ]) {
      expect(await update({ search: next, query: placeholder })).toBe("")
    }
  })

  test("hides placeholders on a new search, for another table or in another workspace", async () => {
    const update = await renderCount()
    expect(await update({ search: { q: "ada" }, query: placeholder })).toBe("")
    expect(await update({ scope: ["sites", "west"], query: placeholder })).toBe("")
    expect(await update({ scope: ["accounts", "east"], query: placeholder })).toBe("")
  })

  test("hides the last search count when the search clears", async () => {
    const update = await renderCount({ search: { q: "ada" } })
    expect(await update({ search: {}, query: placeholder })).toBe("")
    expect(await update({ search: { page: 2 }, query: placeholder })).toBe("")
  })
})
