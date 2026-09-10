/**
 * Keeps `<html data-pointer>` set from the last pointer press until the next Tab. `styles.css`
 * hides the `:focus-visible` ring under that flag.
 *
 * Why: the browser treats focus moved by script as keyboard focus when it cannot tell better,
 * so closing a menu with a click hands focus back to the trigger wearing a keyboard ring. And
 * any key would be too eager: Escape on a mouse-opened menu, or typing into a clicked field,
 * should not summon a ring either. Tab is the one key whose whole point is moving focus, so
 * only it switches back. Call once at app start.
 */
export function trackInputModality() {
  const root = document.documentElement

  window.addEventListener("pointerdown", () => (root.dataset.pointer = ""), true)
  window.addEventListener(
    "keydown",
    event => {
      if (event.key === "Tab") delete root.dataset.pointer
    },
    true,
  )
}
