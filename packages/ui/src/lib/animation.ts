import { useMediaQuery } from "./media"

/**
 * Timing for the JS-driven chart draws, matching the CSS transitions.
 * `ANIMATION_EASING` mirrors the `--ease-out-expo` CSS token — JS cannot read a Tailwind theme
 * token, so the curve is duplicated here on purpose; change one and change the other. It stays
 * space-free so it satisfies recharts' `cubic-bezier(n,n,n,n)` template type.
 */
export const ANIMATION_DURATION = 500
export const ANIMATION_EASING = "cubic-bezier(0.16,1,0.3,1)" as const

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

/**
 * Whether the user asked the OS for less motion. CSS animations honour the media query on
 * their own; this is for the JS-driven ones (recharts' draws).
 */
export function useReducedMotion() {
  return useMediaQuery(REDUCED_MOTION)
}
