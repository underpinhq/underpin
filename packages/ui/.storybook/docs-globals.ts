import { GLOBALS_UPDATED, SET_GLOBALS } from "storybook/internal/core-events"
import type { Globals, GlobalsUpdatedPayload, SetGlobalsPayload } from "storybook/internal/types"
import { addons } from "storybook/preview-api"

/** A string the URL format spells plainly: letters, digits, spaces, `-` and `_`. */
const PLAIN_VALUE = /^[\w -]*$/

/** A hex colour, such as the Theme panel's brand, which the URL format spells `!hex(…)`. */
const HEX_VALUE = /^#[\da-f]{3,8}$/i

/**
 * Spells the globals in the format of the manager's `globals` URL parameter, such as
 * `theme:dark;backgrounds.value:surface`. A value the format cannot carry (another string, an
 * array, `null`) is left out, so the frame keeps its own default for it.
 */
function formatGlobals(globals: Globals, prefix = ""): string[] {
  return Object.entries(globals).flatMap(([key, value]) => {
    const path = prefix + key
    if (typeof value === "boolean") return [`${path}:!${value}`]
    if (typeof value === "number") return [`${path}:${value}`]
    if (typeof value === "string" && PLAIN_VALUE.test(value)) return [`${path}:${value}`]
    if (typeof value === "string" && HEX_VALUE.test(value)) {
      return [`${path}:!hex(${value.slice(1)})`]
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return formatGlobals(value, `${path}.`)
    }
    return []
  })
}

/** The preview frame switches between a docs page and a story without reloading. */
function isDocsPage() {
  return new URLSearchParams(location.search).get("viewMode") === "docs"
}

/** Points every story frame on the page at `globals`, reloading only the frames that differ. */
function applyGlobals(globals: string) {
  const frames = document.querySelectorAll<HTMLIFrameElement>('iframe[src*="viewMode=story"]')
  for (const frame of frames) {
    const url = new URL(frame.src)
    if ((url.searchParams.get("globals") ?? "") === globals) continue
    if (globals) url.searchParams.set("globals", globals)
    else url.searchParams.delete("globals")
    frame.src = url.href
  }
}

/**
 * A docs page renders a story with `docs.story.inline: false` (an overlay) in a frame of its own,
 * whose URL carries no globals, so it would stay light under a dark toolbar. The docs frame writes
 * its own globals into each story frame's URL, and again on every change. Run once per frame,
 * from the preview: only a docs page acts on it.
 */
export function shareDocsGlobals() {
  let globals: string | undefined

  function update(payload: SetGlobalsPayload | GlobalsUpdatedPayload) {
    const own = "userGlobals" in payload ? payload.userGlobals : payload.globals
    globals = formatGlobals(own).join(";")
    if (isDocsPage()) applyGlobals(globals)
  }

  const channel = addons.getChannel()
  channel.on(SET_GLOBALS, update)
  channel.on(GLOBALS_UPDATED, update)

  // A docs page mounts its story frames as it renders, after the globals arrive.
  new MutationObserver(() => {
    if (globals !== undefined && isDocsPage()) applyGlobals(globals)
  }).observe(document, { childList: true, subtree: true })
}
