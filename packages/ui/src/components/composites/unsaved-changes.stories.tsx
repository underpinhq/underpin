import { useState } from "react"
import { expect, screen } from "storybook/test"
import { withRouter } from "../../../.storybook/decorators"
import { enterText, expectOpen } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { Button } from "../primitives/button"
import { Input } from "../primitives/input"
import { UnsavedChangesProvider, useGuardedAction, useUnsavedChanges } from "./unsaved-changes"

function Profile() {
  const [name, setName] = useState("Morgan")
  const [signedOut, setSignedOut] = useState(false)
  const guard = useGuardedAction()
  useUnsavedChanges({ when: name !== "Morgan", onDiscard: () => setName("Morgan") })

  if (signedOut) return <p>Signed out</p>

  return (
    <div className="flex items-center gap-2">
      <Input
        aria-label="Display name"
        value={name}
        onChange={event => setName(event.target.value)}
      />
      <Button
        onClick={() =>
          guard(() => setSignedOut(true), {
            description: "Signing out will discard your edits.",
            action: "Discard and sign out",
          })
        }
      >
        Sign out
      </Button>
    </div>
  )
}

const meta = preview.meta({
  component: UnsavedChangesProvider,
  decorators: [withRouter],
  parameters: { docs: { story: { inline: false, iframeHeight: "420px" } } },
  args: { children: <Profile /> },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sign out" }))
    await expect(canvas.getByText("Signed out")).toBeVisible()
  },
})

export const UnsavedEdits = meta.story({
  play: async ({ canvas, userEvent }) => {
    await enterText(userEvent, canvas.getByRole("textbox"), " Lee")
    await userEvent.click(canvas.getByRole("button", { name: "Sign out" }))
    await expectOpen("alertdialog", "Discard unsaved changes?")
    await expect(screen.getByRole("button", { name: "Discard and sign out" })).toBeVisible()
  },
})
