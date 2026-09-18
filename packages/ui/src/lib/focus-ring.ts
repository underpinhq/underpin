/** A modifier on its own moves nothing, so it says nothing about how the user is driving. */
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock"])

/**
 * Keeps `<html data-pointer>` set from the last pointer press until the next key press.
 * `styles.css` hides the `:focus-visible` ring under that flag.
 *
 * Why: the browser treats focus moved by script as keyboard focus when it cannot tell better,
 * so closing a menu with a click hands focus back to the trigger wearing a keyboard ring. Any
 * key that could move focus clears the flag: Tab, but also the arrows that walk a calendar
 * grid after a mouse opened it. A lone modifier does not, since Shift-click is a pointer
 * gesture. Call once at app start.
 */
export function trackInputModality() {
  const root = document.documentElement

  window.addEventListener("pointerdown", () => (root.dataset.pointer = ""), true)
  window.addEventListener(
    "keydown",
    event => {
      if (!MODIFIER_KEYS.has(event.key)) delete root.dataset.pointer
    },
    true,
  )
}
