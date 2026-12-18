"use client"

import { type ComponentProps, type ReactNode, useState } from "react"
import { labelImage } from "../../lib/aria"
import { variants, type VariantProps } from "../../lib/variants"

type FaviconStatus = "loaded" | "failed"

// Skip www. and read a full Unicode code point for the fallback.
function formatFaviconLetter(name: string) {
  const [letter = ""] = Array.from(name.trim().replace(/^www\./i, ""))

  return letter.toUpperCase()
}

const favicon = variants({
  slots: {
    root: "relative flex shrink-0 items-center justify-center",
    image: [
      "absolute inset-0 m-auto rounded-xs object-contain outline outline-ink/10 -outline-offset-1",
      "bg-[light-dark(transparent,var(--color-ink))]",
    ],
    letter:
      "flex size-full items-center justify-center rounded-[inherit] font-medium text-ink-muted",
  },

  variants: {
    size: {
      xs: {
        root: "size-4 rounded-xs",
        image: "size-full",
        letter: "bg-fill text-2xs",
      },
      sm: {
        root: "size-5 rounded-xs",
        image: "size-full",
        letter: "bg-fill text-2xs",
      },
      lg: {
        root: "size-7 rounded-md bg-fill",
        image: "size-4",
        letter: "text-xs",
      },
      "2xl": {
        root: "size-10 rounded-lg bg-fill",
        image: "size-full rounded-[inherit] object-cover",
        letter: "text-sm",
      },
    },
    loaded: {
      false: { image: "opacity-0" },
    },
  },

  defaultVariants: {
    size: "xs",
  },
})

const IMAGE_SIZES = { xs: 16, sm: 20, lg: 16, "2xl": 40 } as const

type FaviconProps = Omit<ComponentProps<"span">, "children"> &
  VariantProps<typeof favicon> & {
    /** Omit to show the fallback immediately. */
    src?: string | null

    /** Supplies the initial while the icon loads. A leading `www.` is ignored. */
    name?: string

    /** Replaces the initial when the icon is missing or fails to load. */
    fallback?: ReactNode

    /** Provide an accessible name when the icon stands alone. Omit for decorative icons. */
    label?: string
  }

/** Displays a site's icon with a fallback for missing or broken images. */
export function Favicon({
  src,
  name = "",
  fallback,
  label,
  size,
  className,
  ...props
}: FaviconProps) {
  // Track failures by URL so a reused row can load the next site's icon.
  const [status, setStatus] = useState<{ src: string; value: FaviconStatus }>()
  const current = src && status?.src === src ? status.value : undefined
  const isLoaded = current === "loaded"
  const isFailed = !src || current === "failed"

  const styles = favicon({ size, loaded: isLoaded })
  const pixels = IMAGE_SIZES[size ?? "xs"]
  const initial = formatFaviconLetter(name)
  const letter = initial ? <span className={styles.letter()}>{initial}</span> : null

  // A cached image may finish before hydration attaches the load and error listeners.
  function readSettled(image: HTMLImageElement | null) {
    if (!image?.complete || !src || status?.src === src) return
    setStatus({ src, value: image.naturalWidth > 0 ? "loaded" : "failed" })
  }

  return (
    <span className={styles.root({ className })} {...labelImage(label)} {...props}>
      {isFailed ? (fallback ?? letter) : !isLoaded && letter}

      {src && !isFailed && (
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
