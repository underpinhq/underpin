import { FROM_LG, matchesMedia } from "./media"

/**
 * The view transition between a product's own rail and an area's (`AreaRail`): the rail's
 * body drifts 8px and fades out, and the new one drifts in from 8px the other way and fades
 * in (`styles.css`). Entering an area moves it left, leaving moves it right. The page beside
 * it swaps at once.
 */

/** The transition types `styles.css` answers for the rail. */
export type AreaRailType = "area-enter" | "area-leave"

/**
 * Whether the browser can tell one view transition from another, which the rail's step needs:
 * without types, a router that is handed a view transition cross-fades the whole page instead.
 * False on the server.
 */
export function hasViewTransitionTypes() {
  if (typeof CSS === "undefined") return false

  return CSS.supports?.("selector(:active-view-transition-type(a))") ?? false
}

/**
 * The view transition types for a navigation from one area to another, or `false` for none.
 * Pass the area of each page, `undefined` for a page outside every area. A move between two
 * pages of one area leaves the rail still, and so does every move under `lg`, where the rail
 * is hidden and the drawer closes as the page changes. Hand it to the router from both
 * locations rather than from the link, so the browser's Back travels the way the links do:
 * TanStack Router's `defaultViewTransition.types`, for one.
 */
export function getAreaRailTypes(
  from: string | undefined,
  to: string | undefined,
): AreaRailType[] | false {
  if (from === to || !matchesMedia(FROM_LG)) return false

  return [to ? "area-enter" : "area-leave"]
}
