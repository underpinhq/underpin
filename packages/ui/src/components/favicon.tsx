"use client"

import { type ComponentProps, type ReactNode, useState } from "react"
import { variants, type VariantProps } from "../lib/variants"

type FaviconStatus = "loaded" | "failed"

/**
 * The letter standing in for a missing icon: the first character of the name, past a leading
 * `www.`, so "www.github.com" reads "G". Counted by code point, so an emoji stays whole.
 */
function formatFaviconLetter(name: string) {
  const [letter = ""] = Array.from(name.trim().replace(/^www\./i, ""))

  return letter.toUpperCase()
}

// Every size draws the icon at 16px or 20px, the sizes favicons ship at. The image's edge is an
// inset outline, so it shows only around an icon that loaded and never shrinks the box.
const favicon = variants({
  slots: {
    root: "relative flex shrink-0 items-center justify-center",
    image: "absolute inset-0 m-auto rounded-sm outline outline-ink/10 -outline-offset-1",
    letter:
      "flex size-full items-center justify-center rounded-[inherit] font-medium text-ink-muted",
  },

  variants: {
    size: {
      // 16px, bare: a breakdown row, a menu item, a field's prefix.
      sm: {
        root: "size-4 rounded-sm",
        image: "size-full",
        letter: "bg-fill text-2xs",
      },
      // 20px, bare: beside a heading or in a header bar.
      md: {
        root: "size-5 rounded-sm",
        image: "size-full",
        letter: "bg-fill text-2xs",
      },
      // 28px tile holding a 16px icon: a table's identity cell, a settings row's leading mark.
      lg: {
        root: "size-7 rounded-md bg-fill",
        image: "size-4",
        letter: "text-xs",
      },
    },
    loaded: {
      false: { image: "opacity-0" },
    },
  },

  defaultVariants: {
    size: "sm",
  },
})

const IMAGE_SIZES = { sm: 16, md: 20, lg: 16 } as const

type FaviconProps = Omit<ComponentProps<"span">, "children"> &
  VariantProps<typeof favicon> & {
    /**
     * The icon's URL, from your own favicon route or a stored upload. When absent, only the
     * fallback renders.
     */
    src?: string | null

    /**
     * The site's name or hostname; its first letter is the default fallback.
     */
    name: string

    /**
     * Replaces the letter, while the icon loads and after it fails (a globe, a link glyph).
     */
    fallback?: ReactNode

    /**
     * Names the icon for a screen reader, for one with no visible name beside it. Without it
     * the icon is hidden from assistive tech, since the letter would only repeat the name.
     */
    label?: string
  }

/**
 * A site's icon, drawn from the URL you pass. The first letter of `name` (or your `fallback`)
 * stands in while the icon loads, and for good when it fails or there is none.
 */
export function Favicon({ src, name, fallback, label, size, className, ...props }: FaviconProps) {
  // Keyed by URL rather than a flag: a row's site changes under it as data refetches, and a flag
  // would keep the fallback over the next site's icon.
  const [status, setStatus] = useState<{ src: string; value: FaviconStatus }>()
  const current = src && status?.src === src ? status.value : undefined
  const isLoaded = current === "loaded"

  const styles = favicon({ size, loaded: isLoaded })
  const named = label ? ({ role: "img", "aria-label": label } as const) : { "aria-hidden": true }
  const pixels = IMAGE_SIZES[size ?? "sm"]

  // An image that settled before React attached its listeners (a cached icon, or one that loaded
  // before a server-rendered page hydrated) fires no event, so its state is read as it mounts.
  // React calls the ref again on every render, so it stops once this URL has a state.
  function readSettled(image: HTMLImageElement | null) {
    if (!image?.complete || !src || status?.src === src) return
    setStatus({ src, value: image.naturalWidth > 0 ? "loaded" : "failed" })
  }

  return (
    <span className={styles.root({ className })} {...named} {...props}>
      {!isLoaded &&
        (fallback ?? <span className={styles.letter()}>{formatFaviconLetter(name)}</span>)}

      {src && current !== "failed" && (
        <img
          key={src}
          ref={readSettled}
          src={src}
          alt=""
          width={pixels}
          height={pixels}
          loading="lazy"
          className={styles.image()}
          onLoad={() => setStatus({ src, value: "loaded" })}
          onError={() => setStatus({ src, value: "failed" })}
        />
      )}
    </span>
  )
}
