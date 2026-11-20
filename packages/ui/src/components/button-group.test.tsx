import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { registerDom, render } from "../test-dom"

registerDom()

const STYLES = readFileSync(join(import.meta.dir, "..", "styles.css"), "utf8")

/**
 * What `ui-standalone` in `styles.css` rules out: `&:not(<selector>)`. The test runs the inner
 * selector, since happy-dom cannot match a `:not()` that holds a combinator.
 */
function getJoinedSelector() {
  const match = STYLES.match(/@custom-variant ui-standalone \(&:not\((.+)\)\);/)
  if (!match?.[1]) throw new Error("No @custom-variant ui-standalone in styles.css")
  return match[1]
}

/**
 * The elements a group's class applies `utility` to: each `[&>…]:utility` class is read back as
 * the selector Tailwind builds from it and run against the group, the way the browser would.
 */
function getStyled(group: Element, utility: string) {
  const classes = group.className.split(" ").filter(name => name.endsWith(`]:${utility}`))
  return classes.flatMap(name => {
    const selector = name.slice(2, name.lastIndexOf("]:")).replaceAll("_", " ")
    return [...group.querySelectorAll(`:scope${selector}`)]
  })
}

/** The labels of the buttons among `elements`; the spans beside them are out of the flow. */
function getLabels(elements: Element[]) {
  return elements
    .filter(element => element.tagName === "BUTTON")
    .map(element => element.getAttribute("aria-label"))
}

async function renderGroup() {
  const { ButtonGroup } = await import("./button-group")
  const { Button } = await import("./button")

  const view = await render(
    <>
      <ButtonGroup>
        <span data-base-ui-focus-guard="" />
        <Button variant="secondary" aria-label="First" disabled prefix={<svg />} />
        <Button variant="secondary" aria-label="Reasoned" aria-disabled prefix={<svg />} />
        <span hidden>Why it is disabled</span>
        <Button variant="secondary" aria-label="Middle" prefix={<svg />} />
        <Button variant="secondary" aria-label="Last" prefix={<svg />} />
        <span aria-owns="popup" />
      </ButtonGroup>
      <Button variant="secondary" aria-label="Alone" prefix={<svg />} />
    </>,
  )

  const group = document.querySelector("[data-slot=button-group]")
  if (!group) throw new Error("No group rendered")
  return { group, view }
}

describe("ButtonGroup", () => {
  test("finds its ends among the members, past guards, owners and hidden reasons", async () => {
    const { group, view } = await renderGroup()

    const afterFirst = ["Reasoned", "Middle", "Last"]
    expect(getLabels(getStyled(group, "rounded-l-none"))).toEqual(afterFirst)
    expect(getLabels(getStyled(group, "border-l-0"))).toEqual(afterFirst)
    expect(getLabels(getStyled(group, "rounded-r-none"))).toEqual(["First", "Reasoned", "Middle"])

    await view.unmount()
  })

  test("keeps a member's edges and place in every state, and leaves a lone button its own", async () => {
    const { group, view } = await renderGroup()
    const joined = getJoinedSelector()

    const buttons = [...document.querySelectorAll("button")]
    const members = buttons.filter(button => button.parentElement === group)
    expect(getLabels(buttons.filter(button => !button.matches(joined)))).toEqual(["Alone"])

    // A darker edge and a 1px drop are for a lone button; a disabled one fades its content only.
    for (const member of members) {
      const classes = member.className.split(" ")
      const moving = classes.filter(name => /edge-solid|translate-y-px/.test(name))
      expect(moving.length).toBeGreaterThan(0)
      expect(moving.every(name => name.includes("ui-standalone:"))).toBe(true)
      const fades = classes.filter(name => name.includes("opacity"))
      expect(fades.every(name => name.includes(":*:opacity-"))).toBe(true)
    }

    await view.unmount()
  })
})
