import { describe, expect, test } from "bun:test"
import { registerDom, render } from "../test-dom"

registerDom()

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

function getLabels(elements: Element[]) {
  return elements.map(element => element.getAttribute("aria-label") ?? element.tagName)
}

async function renderGroup() {
  const { ButtonGroup } = await import("./button-group")
  const { Button } = await import("./button")

  const view = await render(
    <ButtonGroup>
      <span data-base-ui-focus-guard="" />
      <Button variant="secondary" aria-label="First" disabled prefix={<svg />} />
      <Button variant="secondary" aria-label="Busy" isPending prefix={<svg />} />
      <Button variant="secondary" aria-label="Reasoned" aria-disabled prefix={<svg />} />
      <span hidden>Why it is disabled</span>
      <Button variant="secondary" aria-label="Middle" prefix={<svg />} />
      <Button aria-label="Primary" prefix={<svg />} />
      <span aria-owns="popup" />
    </ButtonGroup>,
  )

  const group = document.querySelector("button")?.parentElement
  if (!group) throw new Error("No group rendered")
  return { group, view }
}

describe("ButtonGroup", () => {
  test("finds its ends among the members, past guards, owners and hidden reasons", async () => {
    const { group, view } = await renderGroup()

    expect(getLabels(getStyled(group, "rounded-l-md"))).toEqual(["First"])
    expect(getLabels(getStyled(group, "rounded-r-md"))).toEqual(["Primary"])
    expect(getLabels(getStyled(group, "border-l-0"))).not.toContain("First")
    expect(getLabels(getStyled(group, "border-l-0"))).toContain("Middle")

    await view.unmount()
  })

  test("keeps every member's edge at one weight, whatever its state", async () => {
    const { group, view } = await renderGroup()

    const members = [...group.querySelectorAll("button")]
    expect(getStyled(group, "border-edge-strong!")).toEqual(expect.arrayContaining(members))
    expect(getStyled(group, "bg-clip-padding")).toEqual(expect.arrayContaining(members))

    // A disabled secondary member fades its content and keeps its edge; a busy one keeps both.
    expect(getLabels(getStyled(group, "opacity-100!"))).toEqual(["First", "Reasoned"])
    const faded = new Set(getStyled(group, "opacity-50").map(child => child.parentElement))
    expect(getLabels([...faded].filter(element => element !== null))).toEqual(["First", "Reasoned"])

    await view.unmount()
  })

  test("darkens a pressed secondary member and leaves a primary one its own press", async () => {
    const { group, view } = await renderGroup()

    expect(getLabels(getStyled(group, "active:bg-fill!"))).toEqual(["Middle"])

    await view.unmount()
  })
})
