import { expect, screen, waitFor } from "storybook/test"

/**
 * Waits for the popup with `role` and `name` to finish its entry animation, which starts
 * transparent, and returns it. A popup renders in a portal, so it is found through `screen`.
 */
export async function expectOpen(role: "dialog" | "alertdialog" | "menu", name: string) {
  const popup = await screen.findByRole(role, { name })
  await waitFor(() => expect(popup).toBeVisible())
  return popup
}
