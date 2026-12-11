import { GLOBALS_UPDATED, SET_GLOBALS } from "storybook/internal/core-events"
import type { Globals } from "storybook/internal/types"
import { addons } from "storybook/preview-api"

/**
 * A docs page renders a story with `docs.story.inline: false` (an overlay) in a frame of its own,
 * whose URL carries no globals, so it would stay light under a dark toolbar. The docs frame
 * writes its own globals into each story frame's URL, in the `globals` format the manager's URL
 * uses, and again on every change.
 */

/** A value the URL format spells plainly: letters, digits, spaces, `-` and `_`. */
const PLAIN_VALUE = /^[\w -]*$/

interface GlobalsPayload {
  globals: Globals
  userGlobals?: Globals
}

/** `{ theme: "dark", backgrounds: { value: "surface" } }` as `theme:dark;backgrounds.value:surface`. */
function formatGlobals(globals: Globals, prefix = ""): string[] {
  return Object.entries(globals).flatMap(([key, value]) => {
    const path = prefix + key
    if (typeof value === "boolean") return [`${path}:!${value}`]
    if (typeof value === "string" && PLAIN_VALUE.test(value)) return [`${path}:${value}`]
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return formatGlobals(value, `${path}.`)
    }
    return []
  })
}

/** Points every story frame on the page at `globals`, reloading only the frames that differ. */
function applyGlobals(globals: string) {
  for (const frame of document.querySelectorAll<HTMLIFrameElement>(
    'iframe[src*="viewMode=story"]',
  )) {
    const url = new URL(frame.getAttribute("src") ?? "", location.href)
    if (url.searchParams.get("globals") === globals) continue
    url.searchParams.set("globals", globals)
    frame.setAttribute("src", url.pathname.slice(1) + url.search)
  }
}

/** Run once per frame, from the preview. Only a docs page holds story frames. */
export function shareDocsGlobals() {
  let globals = ""

  function update({ globals: all, userGlobals }: GlobalsPayload) {
    globals = formatGlobals(userGlobals ?? all).join(";")
    applyGlobals(globals)
  }

  const channel = addons.getChannel()
  channel.on(SET_GLOBALS, update)
  channel.on(GLOBALS_UPDATED, update)

  // A docs page mounts its story frames as it renders, after the globals arrive.
  new MutationObserver(() => {
    if (globals) applyGlobals(globals)
  }).observe(document, { childList: true, subtree: true })
}
