import { describe, expect, test } from "bun:test"
import { type CommandMenuOptionGroup, filterCommandGroups, isCommandMatch } from "./command-menu"

const GROUPS: CommandMenuOptionGroup[] = [
  {
    id: "navigate",
    label: "Navigate",
    items: [
      { id: "tools", label: "Go to tools", href: "/tools" },
      { id: "categories", label: "Go to categories", href: "/categories" },
    ],
  },
  {
    id: "actions",
    label: "Actions",
    items: [{ id: "theme", label: "Toggle theme", keywords: ["dark", "light"] }],
  },
  { id: "empty", items: [] },
]

describe("isCommandMatch", () => {
  test("matches every word, in any order, ignoring case and accents", () => {
    const item = { id: "cafe", label: "Open Café settings" }
    expect(isCommandMatch(item, "cafe")).toBe(true)
    expect(isCommandMatch(item, "SETTINGS open")).toBe(true)
    expect(isCommandMatch(item, "cafe billing")).toBe(false)
  })

  test("matches the keywords", () => {
    expect(isCommandMatch({ id: "theme", label: "Toggle theme", keywords: ["dark"] }, "dark")).toBe(
      true,
    )
  })

  test("matches the detail, also across label and detail", () => {
    const item = { id: "site", label: "Highseat", detail: "highseat.com" }
    expect(isCommandMatch(item, ".com")).toBe(true)
    expect(isCommandMatch(item, "highseat com")).toBe(true)
    expect(isCommandMatch(item, "slype")).toBe(false)
  })
})

describe("filterCommandGroups", () => {
  test("keeps every non-empty group for a blank query", () => {
    expect(filterCommandGroups(GROUPS, "  ").map(group => group.id)).toEqual([
      "navigate",
      "actions",
    ])
  })

  test("keeps the matching rows and drops the groups left empty", () => {
    const groups = filterCommandGroups(GROUPS, "categ")
    expect(groups).toEqual([
      { id: "navigate", label: "Navigate", items: [GROUPS[0]?.items[1]] },
    ] as CommandMenuOptionGroup[])
  })

  test("finds a row by a keyword", () => {
    expect(filterCommandGroups(GROUPS, "dark")[0]?.items.map(item => item.id)).toEqual(["theme"])
  })
})
