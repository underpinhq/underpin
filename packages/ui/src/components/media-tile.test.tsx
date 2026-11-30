import { describe, expect, test } from "bun:test"
import { click, listAxeViolations, registerDom, render } from "../test-dom"

registerDom()

describe("MediaTile", () => {
  test("shows the image with its caption and no veil when ready", async () => {
    const { MediaTile } = await import("./media-tile")

    const view = await render(
      <MediaTile src="https://cdn.test/shot.png" alt="Dashboard" caption="Dashboard" />,
    )

    expect(document.querySelector("img")?.getAttribute("alt")).toBe("Dashboard")
    expect(document.body.textContent).toBe("Dashboard")
    expect(document.querySelector('[role="status"], [role="alert"]')).toBeNull()
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("veils a waiting or uploading tile with its status", async () => {
    const { MediaTile } = await import("./media-tile")

    const view = await render(<MediaTile src="blob:preview" status="waiting" />)
    expect(document.querySelector('[role="status"]')?.textContent).toBe("Waiting")

    await view.rerender(<MediaTile src="blob:preview" status="uploading" />)
    expect(document.querySelector('[role="status"]')?.textContent).toBe("Uploading…")

    await view.unmount()
  })

  test("says why an upload failed and retries on request", async () => {
    const { MediaTile } = await import("./media-tile")
    let retries = 0

    const view = await render(
      <MediaTile
        status="error"
        message="File exceeds the 1 MB upload limit"
        onRetry={() => retries++}
      />,
    )

    const alert = document.querySelector<HTMLElement>('[role="alert"]')
    expect(alert?.textContent).toBe("File exceeds the 1 MB upload limit" + "Retry")
    const retry = alert?.querySelector("button")
    if (!retry) throw new Error("No retry button")
    await click(retry)
    expect(retries).toBe(1)

    await view.unmount()
  })

  test("draws the cover, capture and provider badges and a play button for a video", async () => {
    const { MediaTile } = await import("./media-tile")

    const view = await render(<MediaTile cover capture provider="YouTube" />)

    expect(document.body.textContent).toBe("CoverWebsiteYouTube")
    expect(document.querySelectorAll("svg")).toHaveLength(1)

    await view.unmount()
  })

  test("renders its actions", async () => {
    const { MediaTile } = await import("./media-tile")

    const view = await render(<MediaTile actions={<button type="button" aria-label="Actions" />} />)

    expect(document.querySelector('[aria-label="Actions"]')).not.toBeNull()

    await view.unmount()
  })
})

describe("MediaAddTile", () => {
  test("is a button with its label and hint", async () => {
    const { MediaAddTile } = await import("./media-tile")

    const view = await render(<MediaAddTile hint="Image, or a YouTube link" />)
    const button = document.querySelector("button")

    expect(button?.getAttribute("type")).toBe("button")
    expect(button?.textContent).toBe("Add mediaImage, or a YouTube link")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("asks for the drop while files are held over it", async () => {
    const { MediaAddTile } = await import("./media-tile")

    const view = await render(<MediaAddTile dragOver />)
    const button = document.querySelector("button")

    expect(button?.textContent).toBe("Drop to upload")
    expect(button?.hasAttribute("data-drag-over")).toBe(true)

    await view.unmount()
  })
})
