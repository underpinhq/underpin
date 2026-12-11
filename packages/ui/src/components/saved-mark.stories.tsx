import { useId, useState } from "react"
import { expect, waitFor } from "storybook/test"
import preview from "../../.storybook/preview"
import { SavedMark } from "./saved-mark"
import { Switch } from "./switch"

const meta = preview.meta({
  component: SavedMark,
  args: { saves: 0 },
})

/** Hidden until the first save. */
export const Default = meta.story()

function AutosavedSetting() {
  const [saves, setSaves] = useState(0)
  const id = useId()

  return (
    <div className="flex items-center gap-2">
      <Switch aria-labelledby={id} onCheckedChange={() => setSaves(count => count + 1)} />
      <span id={id} className="text-sm text-ink">
        Public dashboard
      </span>
      <SavedMark saves={saves} className="ml-1" />
    </div>
  )
}

/** Shows for two seconds after each save, and a screen reader hears it once. */
export const AfterSave = meta.story({
  render: () => <AutosavedSetting />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("switch", { name: "Public dashboard" }))
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Saved"))
  },
})
