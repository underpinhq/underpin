import { useState } from "react"
import { expect, waitFor } from "storybook/test"
import { formatNumber } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { CharacterCounter } from "./character-counter"
import { Input } from "./input"
import { Label } from "./label"

const TITLE = "Northwind: privacy-first analytics"

const meta = preview.meta({
  component: CharacterCounter,
  args: { id: "meta-title-count", value: TITLE, limit: 60, format: formatNumber },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("34 of 60 characters")).toBeInTheDocument()
  },
})

/** Near the limit: 90% of it by default. */
export const Warning = meta.story({
  args: { value: "Northwind: privacy-first analytics for every site you run" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-tone]")).toHaveAttribute("data-tone", "warning")
  },
})

/** Past the limit. The typing is never stopped, so a reader can paste and then trim. */
export const Over = meta.story({
  args: { value: "Northwind: privacy-first analytics for every site and app you run" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-tone]")).toHaveAttribute("data-tone", "danger")
  },
})

function MetaTitleField() {
  const [value, setValue] = useState(TITLE)

  return (
    <div className="flex w-96 flex-col gap-2">
      <Label htmlFor="meta-title">Meta title</Label>
      <Input
        id="meta-title"
        value={value}
        aria-describedby="meta-title-count"
        onChange={event => setValue(event.target.value)}
      />
      <div className="flex justify-end">
        <CharacterCounter id="meta-title-count" value={value} limit={60} format={formatNumber} />
      </div>
    </div>
  )
}

/** Beside a field it describes. Crossing into the warning tone is announced. */
export const WithField = meta.story({
  render: () => <MetaTitleField />,
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Meta title" })
    await userEvent.type(field, " for every site you run")
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("3 characters left"))
  },
})
