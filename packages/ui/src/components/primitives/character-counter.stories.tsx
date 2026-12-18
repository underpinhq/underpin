import { useState } from "react"
import { expect, waitFor } from "storybook/test"
import { formatNumber } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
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

/** Warnings start at 90% of the limit by default. */
export const Warning = meta.story({
  args: { value: "Northwind: privacy-first analytics for every site you run" },
})

/** Users can paste a longer value and trim it afterwards. */
export const Over = meta.story({
  args: { value: "Northwind: privacy-first analytics for every site and app you run" },
})

function MetaTitleField() {
  const [value, setValue] = useState(TITLE)

  return (
    <div className="flex w-96 flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="meta-title">Meta title</Label>
        <CharacterCounter id="meta-title-count" value={value} limit={60} format={formatNumber} />
      </div>
      <Input
        id="meta-title"
        value={value}
        aria-describedby="meta-title-count"
        onChange={event => setValue(event.target.value)}
      />
    </div>
  )
}

/** Screen readers announce when the count reaches the warning threshold. */
export const WithField = meta.story({
  render: () => <MetaTitleField />,
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Meta title" })
    await userEvent.type(field, " for every site you run")
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("3 characters left"))
  },
})
