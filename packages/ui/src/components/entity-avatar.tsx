import type { ComponentProps, ReactNode } from "react"
import { variants, type VariantProps } from "../lib/variants"
import { Avatar, AvatarFallback, AvatarImage } from "./avatar"

/**
 * The initials standing in for a missing image: a name of two characters or less as it is,
 * otherwise the first letter of each of its first two words. Counted by code point, so an emoji
 * stays whole.
 */
function formatInitials(name: string) {
  const value = name.trim()

  if (Array.from(value).length <= 2) {
    return Array.from(value.toUpperCase())
  }

  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => Array.from(word)[0]?.toUpperCase() ?? "")
}

/**
 * The second initial shows only once the fallback is 2.5em wide, measured in its own font size.
 * Inter's widest capital pair is about 2em wide, so two letters always keep some room on each side,
 * and the rule follows the avatar's rendered width, including a size set through `className`.
 */
function Initials({ name }: { name: string }) {
  const [first, second] = formatInitials(name)

  return (
    <>
      {first}
      {second && <span className="hidden @min-[2.5em]:inline">{second}</span>}
    </>
  )
}

// Radius lives on the root, which clips its children, and grows with the box (`sm`, `lg`, `xl`). The
// edge is an inset outline rather than a border, so it draws over the artwork instead of shrinking
// the box it sits in. Initials are two letters at most, in 500, and drop to one when the box is too
// narrow for two (see `Initials`).
//
// At `md` and `lg` the inset is padding on the root and the image takes the frame's radius minus
// that padding. Padding on the image itself would leave the picture's corners square, since a
// radius rounds only the outer edge of the padding. The fallback is absolutely placed, so its fill
// still covers the whole frame inside the padding.
const entityAvatar = variants({
  slots: {
    root: "outline outline-edge-subtle -outline-offset-1",
    image: "p-[7.5%]",
    fallback: "@container absolute inset-0 font-medium text-ink-secondary",
  },

  variants: {
    size: {
      // 20px: the identity mark of a nav row or menu item, flush.
      sm: {
        root: "size-5 rounded-sm",
        image: "p-0",
        fallback: "text-2xs",
      },
      // 36px: list rows and cards. A 2px inset inside a 10px frame leaves an 8px image radius.
      md: {
        root: "size-9 rounded-lg p-0.5",
        image: "rounded-md p-0",
        fallback: "text-control",
      },
      // 56px: the logo field. A 4px inset inside a 14px frame leaves a 10px image radius.
      lg: {
        root: "size-14 rounded-xl p-1",
        image: "rounded-lg p-0",
        fallback: "text-xl",
      },
    },
    /**
     * Drop the inset around the image, for artwork that already fills its square edge to edge.
     */
    flush: {
      true: { root: "p-0", image: "rounded-none p-0" },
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
     * the avatar is hidden from assistive tech, since the initials would only repeat the name.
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
  const named = label ? ({ role: "img", "aria-label": label } as const) : { "aria-hidden": true }

  return (
    <Avatar className={styles.root({ className })} {...named} {...props}>
      {src && <AvatarImage src={src} alt="" className={styles.image()} />}

      <AvatarFallback className={styles.fallback()}>
        {fallback ?? <Initials name={name} />}
      </AvatarFallback>
    </Avatar>
  )
}
