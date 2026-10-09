import type { ComponentProps, ReactNode } from "react"
import { variants, type VariantProps } from "../lib/variants"
import { Avatar, AvatarFallback, AvatarImage } from "./avatar"

/**
 * The initials standing in for a missing image: a name of two characters or less as it is,
 * otherwise the first letter of each word, capped at `max` (uncapped when `max` is 0). Letters
 * are counted by code point, so an emoji or another character outside the basic plane stays
 * whole.
 */
function formatInitials(name: string, max = 0) {
  const value = name.trim()

  if (Array.from(value).length <= 2) {
    return value.toUpperCase()
  }

  const initials = value
    .split(/\s+/)
    .filter(Boolean)
    .map(word => Array.from(word)[0]?.toUpperCase() ?? "")

  return (max > 0 ? initials.slice(0, max) : initials).join("")
}

// Radius lives on the root, which clips its children. The edge is an inset outline rather than
// a border, so it draws over the artwork instead of shrinking the box it sits in.
const entityAvatar = variants({
  slots: {
    root: "rounded-md outline outline-foreground/10 -outline-offset-1",
    image: "p-[7.5%]",
    fallback: "",
  },

  variants: {
    size: {
      // 20px: the identity mark of a nav row or menu item, with no edge, flush, two initials.
      sm: {
        root: "size-5 rounded-sm outline-none",
        image: "p-0",
        fallback: "text-xs",
      },
      // 36px: list rows and cards.
      md: { root: "size-9" },
      // 56px: the logo field.
      lg: { root: "size-14" },
    },
    /**
     * Drop the inset around the image, for artwork that already fills its square (a favicon).
     */
    flush: {
      true: { image: "p-0" },
    },
  },
})

type EntityAvatarProps = Omit<ComponentProps<typeof Avatar>, "className"> &
  VariantProps<typeof entityAvatar> & {
    className?: string

    /**
     * The image source (e.g. a favicon URL). When absent, only the fallback renders.
     */
    src?: string | null

    /**
     * The entity's display name; its initials are the default fallback.
     */
    name: string

    /**
     * Overrides the initials derived from `name`.
     */
    fallback?: ReactNode

    /**
     * Names the avatar for a screen reader, for one with no visible name beside it. Without it
     * the avatar is hidden from assistive tech, since the name beside it already says who it
     * is and the initials would only repeat it.
     */
    label?: string
  }

export function EntityAvatar({
  src,
  name,
  fallback,
  size,
  flush,
  label,
  className,
  ...props
}: EntityAvatarProps) {
  const styles = entityAvatar({ size, flush })
  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
  const named = label ? ({ role: "img", "aria-label": label } as const) : { "aria-hidden": true }

  return (
    <Avatar className={styles.root({ className })} {...named} {...props}>
      {src && <AvatarImage src={src} alt="" className={styles.image()} />}

      <AvatarFallback className={styles.fallback()}>
        {fallback ?? formatInitials(name, size === "sm" ? 2 : 3)}
      </AvatarFallback>
    </Avatar>
  )
}
