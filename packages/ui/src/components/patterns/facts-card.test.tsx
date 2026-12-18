import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../../test-dom"

registerDom()

function readRows() {
  return [...document.querySelectorAll("dl > div")].map(row => [
    row.firstElementChild?.textContent,
    row.lastElementChild?.textContent,
  ])
}

describe("FactsCard", () => {
  test("lists its facts in order, a missing value as a dash", async () => {
    const { FactsCard } = await import("./facts-card")

    const view = await render(
      <FactsCard
        title="Account"
        description="How the account signs in."
        facts={[
          ["Email verified", "Yes"],
          ["Referred by", null],
          ["Role", undefined],
        ]}
      />,
    )

    expect(readRows()).toEqual([
      ["Email verified", "Yes"],
      ["Referred by", "–"],
      ["Role", "–"],
    ])
    expect(document.querySelectorAll("dl")).toHaveLength(1)
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("a plain `FactList` lists a record's rows with no card, the ID truncating with copy", async () => {
    const { CopyFact, FactList } = await import("./facts-card")

    const view = await render(
      <FactList
        variant="plain"
        facts={[
          ["ID", <CopyFact key="id" value="ad_123" />],
          ["Submitted", "Dec 3, 2026"],
          ["Updated", null],
        ]}
      />,
    )

    expect(readRows()).toEqual([
      ["ID", "ad_123"],
      ["Submitted", "Dec 3, 2026"],
      ["Updated", "–"],
    ])
    expect(document.querySelector("dl")?.dataset.variant).toBe("plain")
    expect(document.querySelector(".font-mono")?.classList.contains("truncate")).toBe(true)
    expect(document.querySelector("button")).not.toBeNull()
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("a long value truncates and its label keeps its width", async () => {
    const { FactsCard } = await import("./facts-card")

    const view = await render(
      <FactsCard
        title="Advertiser"
        facts={[["Email", "very.long.email.address.for.testing.overflow@subdomain.example.com"]]}
      />,
    )

    const row = document.querySelector("dl > div")
    expect(row?.querySelector("dt")?.className).toContain("shrink-0")
    expect(row?.querySelector("dd")?.className).toContain("min-w-0")
    expect(row?.querySelector("dd")?.className).toContain("truncate")

    await view.unmount()
  })

  test("two facts may share a label", async () => {
    const { FactsCard } = await import("./facts-card")
    const errors: unknown[] = []
    const original = console.error
    console.error = (...args: unknown[]) => errors.push(args)

    const view = await render(
      <FactsCard
        title="Billing"
        facts={[
          ["Customer", "cus_1"],
          ["Customer", "cus_2"],
        ]}
      />,
    )

    console.error = original
    expect(readRows()).toEqual([
      ["Customer", "cus_1"],
      ["Customer", "cus_2"],
    ])
    expect(errors).toEqual([])

    await view.unmount()
  })
})
