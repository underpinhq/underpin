import { expect, screen, type userEvent as storybookUserEvent, waitFor } from "storybook/test"

/**
 * Waits for the popup with `role` and `name` to finish its entry animation, which starts
 * transparent, and returns it. A popup renders in a portal, so it is found through `screen`.
 */
export async function expectOpen(role: "dialog" | "alertdialog" | "menu", name: string) {
  const popup = await screen.findByRole(role, { name })
  await waitFor(() => expect(popup).toBeVisible())
  return popup
}

/**
 * Enters `text` into `field` as one paste. A docs page renders an overlay's story in a frame of its
 * own that does not have focus: a click there moves none, and a popup that re-renders on the first
 * key takes the focus the next keys need. So the field is focused directly and filled at once.
 */
export async function enterText(
  userEvent: Pick<typeof storybookUserEvent, "paste">,
  field: HTMLElement,
  text: string,
) {
  field.focus()
  await userEvent.paste(text)
}

/**
 * Waits for the shared tooltip to show `text` and finish its entry animation. A control with a
 * disabled reason also holds the reason in a hidden element, which this skips.
 */
export async function expectTooltip(text: string | RegExp) {
  await waitFor(() => {
    const shown = screen.getAllByText(text).filter(element => !element.closest("[hidden]"))
    return expect(shown.at(-1)).toBeVisible()
  })
}
