import { type RefObject, useLayoutEffect } from "react"

const FADE = 12
const CHOICES = '[role="tab"], [role="radio"]'

function watchRow(row: HTMLElement) {
  let min = 0
  let max = 0

  function fade() {
    const left = row.scrollLeft > min + 1
    const right = row.scrollLeft < max - 1
    row.style.maskImage =
      left || right
        ? `linear-gradient(to right, transparent, var(--color-ink) ${left ? FADE : 0}px, var(--color-ink) calc(100% - ${right ? FADE : 0}px), transparent)`
        : ""
  }

  function reveal(choice: HTMLElement) {
    // Leave room for both fades unless the label needs that space.
    const inset = Math.min(FADE, Math.max(0, (row.clientWidth - choice.offsetWidth) / 2))
    const start = Math.max(min, choice.offsetLeft - inset)
    const end = Math.min(max, choice.offsetLeft + choice.offsetWidth - row.clientWidth + inset)
    if (row.scrollLeft > start) row.scrollLeft = start
    else if (row.scrollLeft < end) row.scrollLeft = end
    fade()
  }

  function refresh() {
    const overflow = row.scrollWidth - row.clientWidth
    if (overflow <= 0 || getComputedStyle(row).overflowX === "visible") {
      if (min !== max) row.style.maskImage = ""
      min = max = 0
      return
    }

    // scrollLeft runs from a negative value to zero in a right-to-left row.
    const rtl = getComputedStyle(row).direction === "rtl"
    min = rtl ? -overflow : 0
    max = rtl ? 0 : overflow
    const active = row.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"], [role="radio"][aria-checked="true"]',
    )
    if (active) reveal(active)
    else fade()
  }

  function focus(event: FocusEvent) {
    if (min !== max && event.target instanceof HTMLElement && event.target.matches(CHOICES)) {
      reveal(event.target)
    }
  }

  // A new count may widen an earlier tab. Ignore the moving indicator so an animation
  // never interrupts someone scrolling to a different option.
  const resize = new ResizeObserver(refresh)
  function watchSizes() {
    resize.disconnect()
    resize.observe(row)
    for (const choice of row.querySelectorAll(CHOICES)) resize.observe(choice)
  }

  const selection = new MutationObserver(changes => {
    if (changes.some(change => change.type === "childList" && change.target === row)) watchSizes()
    refresh()
  })
  selection.observe(row, {
    subtree: true,
    attributeFilter: ["aria-selected", "aria-checked"],
    childList: true,
  })
  watchSizes()
  refresh()
  row.addEventListener("scroll", fade)
  row.addEventListener("focusin", focus)
  return () => {
    selection.disconnect()
    resize.disconnect()
    row.removeEventListener("scroll", fade)
    row.removeEventListener("focusin", focus)
  }
}

/** Reveal a route change, including browser Back. A swipe updates only the fades. */
export function useChoiceScroll(ref: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    if (ref.current) return watchRow(ref.current)
  }, [ref])
}
