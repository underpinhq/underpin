import { useEffect, useState, useSyncExternalStore } from "react"
import { LOGO_LOADERS } from "./generated/browsers.js"
import { FLAG_LOADERS } from "./generated/flags.js"
import { findBrowserLogo } from "./names.js"

type Loader = () => Promise<{ default: string }>

const cache = new Map<Loader, string>()
const pending = new Map<Loader, Promise<string>>()

// Share pending loads across rows. Cache only successes so callers can retry.
export function loadImage(loader: Loader): Promise<string> {
  const cached = cache.get(loader)

  if (cached) {
    return Promise.resolve(cached)
  }

  let promise = pending.get(loader)

  if (!promise) {
    promise = loader().then(
      module => {
        cache.set(loader, module.default)
        pending.delete(loader)
        return module.default
      },
      (error: unknown) => {
        pending.delete(loader)
        throw error
      },
    )
    pending.set(loader, promise)
  }

  return promise
}

function findFlagLoader(code: string | null | undefined): Loader | undefined {
  const key = code?.trim().toLowerCase()
  return key ? FLAG_LOADERS[key] : undefined
}

function findLogoLoader(name: string | null | undefined): Loader | undefined {
  const logo = name ? findBrowserLogo(name) : undefined
  return logo ? LOGO_LOADERS[logo] : undefined
}

/** Returns a data URI for an ISO 3166-1 alpha-2 code (any case) or `undefined` for no match. */
export async function loadFlag(code: string): Promise<string | undefined> {
  const loader = findFlagLoader(code)
  return loader ? loadImage(loader) : undefined
}

/** Returns a data URI for a `parseUserAgent` browser name, or `undefined` if no logo exists. */
export async function loadBrowserLogo(name: string): Promise<string | undefined> {
  const loader = findLogoLoader(name)
  return loader ? loadImage(loader) : undefined
}

export interface PreloadedImages {
  /** ISO 3166-1 alpha-2 codes in either case. */
  flags?: readonly string[]
  /** Browser names from `parseUserAgent`. */
  browsers?: readonly string[]
}

/** Await before rendering a list to skip placeholders on the client after hydration. */
export async function preloadImages(images: PreloadedImages): Promise<void> {
  await Promise.all([
    ...(images.flags ?? []).map(loadFlag),
    ...(images.browsers ?? []).map(loadBrowserLogo),
  ])
}

export interface LoadedImage {
  loader: Loader
  image: string | null
}

export function selectImage(
  loader: Loader | undefined,
  isHydrated: boolean,
  loaded: LoadedImage | undefined,
): string | null | undefined {
  if (!loader) {
    return null
  }

  // Match the server placeholder during hydration, even for cached images.
  if (!isHydrated) {
    return
  }

  // A previous load may belong to a different flag or logo.
  if (loaded?.loader === loader) {
    return loaded.image
  }

  return cache.get(loader)
}

function subscribeToNothing(): () => void {
  return () => {}
}

// Client-only trees can use preloaded images on their first render.
function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  )
}

function useImage(loader: Loader | undefined): string | null | undefined {
  const isHydrated = useIsHydrated()
  const [loaded, setLoaded] = useState<LoadedImage>()

  useEffect(() => {
    if (!loader || cache.has(loader)) {
      return
    }

    let active = true

    loadImage(loader).then(
      image => {
        if (active) {
          setLoaded({ loader, image })
        }
      },
      () => {
        if (active) {
          setLoaded({ loader, image: null })
        }
      },
    )

    return () => {
      active = false
    }
  }, [loader])

  return selectImage(loader, isHydrated, loaded)
}

/** Returns a data URI, `undefined` until loaded and hydrated, or `null` if missing or failed. */
export function useFlag(code: string | null | undefined): string | null | undefined {
  return useImage(findFlagLoader(code))
}

/** Returns a data URI, `undefined` until loaded and hydrated, or `null` if missing or failed. */
export function useBrowserLogo(name: string | null | undefined): string | null | undefined {
  return useImage(findLogoLoader(name))
}
