import { describe, expect, test } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import { Menu } from "./menu"
import { ResponsiveMenuGroups, type ResponsiveMenuItem } from "./responsive-menu"

// The popup renders through a portal, which a server render skips, so the rows mount straight
// under an open menu root.
function renderGroups(groups: ResponsiveMenuItem[][]) {
  const html = renderToStaticMarkup(
    <Menu open>
      <ResponsiveMenuGroups groups={groups} />
    </Menu>,
  )

  // Each chunk starts inside a row's opening tag and runs up to the next row's attributes.
  return html
    .split(`role="group"`)
    .slice(1)
    .map(group =>
      group
        .split(`role="menuitemradio"`)
        .slice(1)
        .map(row => ({
          label: row.slice(row.indexOf(">") + 1).replace(/<[^>]*(>|$)/g, ""),
          checked: row.includes(`aria-checked="true"`),
        })),
    )
}

function item(label: string, selected?: boolean): ResponsiveMenuItem {
  return { label, selected, onClick: () => {} }
}

describe("ResponsiveMenuGroups", () => {
  test("checks the selected row of every group", () => {
    const groups = renderGroups([
      [item("Last touch", true), item("First touch")],
      [item("7-day lookback"), item("30-day lookback", true)],
    ])

    expect(groups).toEqual([
      [
        { label: "Last touch", checked: true },
        { label: "First touch", checked: false },
      ],
      [
        { label: "7-day lookback", checked: false },
        { label: "30-day lookback", checked: true },
      ],
    ])
  })

  test("checks nothing in a group with no selection", () => {
    const groups = renderGroups([[item("Today"), item("Yesterday")], [item("Custom range…")]])

    expect(groups).toEqual([
      [
        { label: "Today", checked: false },
        { label: "Yesterday", checked: false },
      ],
      [{ label: "Custom range…", checked: false }],
    ])
  })
})

describe("ResponsiveMenuGroups with headings", () => {
  test("names each group by its heading and still checks its selected row", () => {
    const html = renderToStaticMarkup(
      <Menu open>
        <ResponsiveMenuGroups
          groups={[
            { label: "Model", items: [item("Last touch", true), item("Linear")] },
            { label: "Lookback", items: [item("7 days"), item("30 days", true)] },
          ]}
        />
      </Menu>,
    )

    expect(html).toContain(">Model<")
    expect(html).toContain(">Lookback<")
    expect(html.match(/aria-checked="true"/g)).toHaveLength(2)
  })
})
