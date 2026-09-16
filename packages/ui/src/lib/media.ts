import { useSyncExternalStore } from "react"

/**
 * Below Tailwind's `sm` (40rem), i.e. the phone layout. Kept as a constant so this JS-driven
 * switch flips on exactly the same pixel as the `max-sm:` classes components style with.
 */
const BELOW_SM = "(max-width: 39.9375rem)"

interface MediaQueryStore {
  subscribe: (onChange: () => void) => () => void
  getSnapshot: () => boolean
}

// One store per query string, so every component watching the same query shares a listener
// and `useSyncExternalStore` gets the referentially stable callbacks it compares on.
const stores = new Map<string, MediaQueryStore>()

// `matchMedia` is only ever touched inside these callbacks, which is what keeps the module
// importable on the server.
function storeFor(query: string): MediaQueryStore {
  const existing = stores.get(query)
  if (existing) return existing

  const store: MediaQueryStore = {
    subscribe(onChange) {
      const list = matchMedia(query)
      list.addEventListener("change", onChange)
      return () => list.removeEventListener("change", onChange)
    },
    getSnapshot() {
      return matchMedia(query).matches
    },
  }
  stores.set(query, store)

  return store
}

function serverSnapshot() {
  return false
}

/**
 * Whether a media query matches, re-rendering when that changes. False on the server and
 * through hydration, so the first client render matches the markup; React then re-renders
 * with the truth. Pass a module constant: the store is keyed on the string.
 */
export function useMediaQuery(query: string): boolean {
  const { subscribe, getSnapshot } = storeFor(query)

  return useSyncExternalStore(subscribe, getSnapshot, serverSnapshot)
}

/**
 * Whether the viewport is under `sm`. A component that swaps on it remounts when the
 * breakpoint is crossed, which only ever happens on a resize.
 */
export function useBelowSm() {
  return useMediaQuery(BELOW_SM)
}
