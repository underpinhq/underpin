/**
 * Classes the media parts share (`MediaTile`, `CoverImageField`). Kept in `lib/` so they stay
 * out of the public exports.
 */

/**
 * The veil over media that is not ready: the surface at 80%, so the local preview under it still
 * shows, and its status centred in it.
 */
export const mediaVeilClasses =
  "absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/80 px-4 text-center text-xs font-medium text-ink-secondary"

/** The edge drawn over a picture, so a light image still has a border on a light card. */
export const mediaEdgeClasses =
  "pointer-events-none absolute inset-0 rounded-[inherit] border border-edge-subtle"
