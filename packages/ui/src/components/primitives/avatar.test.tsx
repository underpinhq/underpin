import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render, stubImages } from "../../test-dom"

registerDom()

function findRoot() {
  return document.querySelector('[data-slot="avatar"]')
}

describe("Avatar", () => {
  test("is hidden from assistive tech beside a visible name", async () => {
    const { Avatar } = await import("./avatar")

    const view = await render(
      <p>
        <Avatar name="Piotr Kulpinski" size="lg" />
        Piotr Kulpinski
      </p>,
    )

    expect(findRoot()?.getAttribute("aria-hidden")).toBe("true")
    expect(findRoot()?.textContent).toBe("PK")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("takes its name from `label` when it stands alone", async () => {
    const { Avatar } = await import("./avatar")

    const view = await render(<Avatar name="Acme" label="Acme" />)

    expect(document.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Acme")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("keeps a character outside the basic plane whole in the initials", async () => {
    const { Avatar } = await import("./avatar")

    const view = await render(<Avatar name="🚀 Rocket  Labs" size="lg" />)

    expect(document.body.textContent).toBe("🚀R")

    await view.unmount()
  })

  test.each([
    ["xs", "P"],
    ["sm", "P"],
    ["md", "PK"],
    ["2xl", "PK"],
  ] as const)("shows the initials that fit at %s", async (size, initials) => {
    const { Avatar } = await import("./avatar")

    const view = await render(<Avatar name="Piotr Kulpinski" size={size} />)

    expect(findRoot()?.textContent).toBe(initials)

    await view.unmount()
  })

  test("is a circle by default and a square with the size's radius when asked", async () => {
    const { Avatar } = await import("./avatar")

    const view = await render(<Avatar name="Ada Lovelace" />)

    expect(findRoot()?.classList).toContain("rounded-full")
    expect(findRoot()?.classList).toContain("size-6")

    await view.rerender(<Avatar name="Acme" size="xl" shape="square" />)

    expect(findRoot()?.classList).toContain("rounded-(--avatar-radius)")
    expect(findRoot()?.classList).toContain("[--avatar-radius:var(--radius-lg)]")
    expect(findRoot()?.classList).not.toContain("rounded-full")

    await view.unmount()
  })

  test("draws its edge on a square by default and on a circle when asked", async () => {
    const { Avatar } = await import("./avatar")

    const view = await render(<Avatar name="Acme" shape="square" />)

    expect(findRoot()?.classList).toContain("outline-edge-subtle")

    await view.rerender(<Avatar name="Acme" shape="square" outline={false} />)

    expect(findRoot()?.classList).not.toContain("outline-edge-subtle")

    await view.rerender(<Avatar name="Ada Lovelace" />)

    expect(findRoot()?.classList).not.toContain("outline-edge-subtle")

    await view.rerender(<Avatar name="Ada Lovelace" outline />)

    expect(findRoot()?.classList).toContain("outline-edge-subtle")

    await view.unmount()
  })

  test("insets a square image and keeps its corners concentric with the frame", async () => {
    stubImages({ complete: true, naturalWidth: 64 })
    const { Avatar } = await import("./avatar")

    const view = await render(
      <Avatar name="Acme" size="3xl" shape="square" inset src="https://icons.test/logo.png" />,
    )

    const image = document.querySelector("img")

    expect(findRoot()?.classList).toContain("p-(--avatar-inset,0px)")
    expect(image?.classList).toContain(
      "rounded-[calc(var(--avatar-radius)-var(--avatar-inset,0px))]",
    )

    await view.unmount()
  })

  test("holds the initials back while an image loads", async () => {
    stubImages({ complete: false })
    const { Avatar } = await import("./avatar")

    const view = await render(<Avatar name="Ada Lovelace" src="https://photos.test/ada.png" />)

    expect(findRoot()?.textContent).toBe("")

    await view.unmount()
  })
})

describe("AvatarGroup", () => {
  const PEOPLE = [
    "Ada Lovelace",
    "Grace Hopper",
    "Alan Turing",
    "Linus Torvalds",
    "Margaret Hamilton",
  ]

  test("draws four avatars and counts the rest", async () => {
    const { Avatar, AvatarGroup } = await import("./avatar")

    const view = await render(
      <AvatarGroup>
        {PEOPLE.map(name => (
          <Avatar key={name} name={name} />
        ))}
      </AvatarGroup>,
    )

    expect(document.querySelectorAll('[data-slot="avatar"]')).toHaveLength(4)
    expect(document.body.textContent).toBe("ALGHATLT+1")

    await view.unmount()
  })

  test("counts from `total` when the avatars are only the first few", async () => {
    const { Avatar, AvatarGroup } = await import("./avatar")

    const view = await render(
      <AvatarGroup total={16}>
        {PEOPLE.slice(0, 4).map(name => (
          <Avatar key={name} name={name} />
        ))}
      </AvatarGroup>,
    )

    expect(document.body.textContent?.endsWith("+12")).toBe(true)

    await view.unmount()
  })

  test("hands its size to each avatar and draws every one as a circle", async () => {
    const { Avatar, AvatarGroup } = await import("./avatar")

    const view = await render(
      <AvatarGroup size="lg">
        <Avatar name="Figma" shape="square" />
        <Avatar name="Sketch" size="xl" />
      </AvatarGroup>,
    )

    const [first, second] = document.querySelectorAll('[data-slot="avatar"]')

    expect(first?.classList).toContain("size-7")
    expect(first?.classList).toContain("rounded-full")
    expect(first?.classList).not.toContain("rounded-(--avatar-radius)")
    expect(second?.classList).toContain("size-8")

    await view.unmount()
  })

  test("is one named image when it has a label, and hidden without one", async () => {
    const { Avatar, AvatarGroup } = await import("./avatar")

    const view = await render(
      <AvatarGroup label="Used by 2 people">
        <Avatar name="Ada Lovelace" />
        <Avatar name="Grace Hopper" />
      </AvatarGroup>,
    )

    const group = document.querySelector('[data-slot="avatar-group"]')

    expect(group?.getAttribute("role")).toBe("img")
    expect(group?.getAttribute("aria-label")).toBe("Used by 2 people")
    expect(await listAxeViolations()).toEqual([])

    await view.rerender(
      <AvatarGroup>
        <Avatar name="Ada Lovelace" />
      </AvatarGroup>,
    )

    expect(document.querySelector('[data-slot="avatar-group"]')?.getAttribute("aria-hidden")).toBe(
      "true",
    )

    await view.unmount()
  })
})
