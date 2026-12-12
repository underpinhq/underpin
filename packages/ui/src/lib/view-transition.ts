import { FROM_LG, matchesMedia } from "./media"

export type AreaRailType = "area-enter" | "area-leave"

/** Checks for typed transitions to avoid fading the entire page. Returns `false` on the server. */
export function hasViewTransitionTypes() {
  if (typeof CSS === "undefined") return false

  return CSS.supports?.("selector(:active-view-transition-type(a))") ?? false
}

/**
 * Derives the desktop rail transition from route locations so Back works too. Return `undefined`
 * from `findArea` outside an area. Initial loads and unchanged areas skip the transition.
 */
export function getAreaRailTypes<Location>(
  from: Location | undefined,
  to: Location,
  findArea: (location: Location) => string | undefined,
): AreaRailType[] | false {
  if (from === undefined || !matchesMedia(FROM_LG)) return false

  const fromArea = findArea(from)
  const toArea = findArea(to)
  if (fromArea === toArea) return false

  return [toArea ? "area-enter" : "area-leave"]
}
