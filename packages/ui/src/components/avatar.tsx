"use client"

import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar"
import { getInitials } from "@underpin/utils"
import {
  Children,
  type ComponentProps,
  createContext,
  isValidElement,
  type ReactNode,
  use,
} from "react"
import { labelImage } from "../lib/aria"
import { variants, type VariantProps } from "../lib/variants"

/**
 * How long the initials wait for an image before they show, so a photo that loads quickly never
 * flashes the initials first. An avatar with no image shows them at once.
 */
const FALLBACK_DELAY = 600

/**
 * The corner radius of a square avatar at each size.
 */
const AVATAR_RADIUS = {
  xs: "[--avatar-radius:var(--radius-xs)]",
  sm: "[--avatar-radius:var(--radius-sm)]",
  md: "[--avatar-radius:var(--radius-sm)]",
  lg: "[--avatar-radius:var(--radius-md)]",
  xl: "[--avatar-radius:var(--radius-lg)]",
  "2xl": "[--avatar-radius:var(--radius-xl)]",
  "3xl": "[--avatar-radius:var(--radius-xl)]",
}

/** A hairline edge inside the box: an outline draws over the artwork instead of shrinking it. */
const edgeClasses = "outline outline-edge-subtle -outline-offset-1"

// From `lg` up, each size sets the padding of an inset avatar (`--avatar-inset`). An inset image
// takes the frame's radius minus that padding, so its corners stay concentric with the frame's. The
// fallback is absolutely placed, so its fill covers the whole frame, padding included.
const avatar = variants({
  slots: {
    root: "relative flex shrink-0 select-none overflow-clip",
    image: "size-full object-cover",
    fallback:
      "absolute inset-0 flex items-center justify-center bg-fill font-medium text-ink-secondary",
  },

  variants: {
    size: {
      xs: { root: [AVATAR_RADIUS.xs, "size-4"], fallback: "text-2xs" },
      sm: { root: [AVATAR_RADIUS.sm, "size-5"], fallback: "text-2xs" },
      md: { root: [AVATAR_RADIUS.md, "size-6"], fallback: "text-2xs" },
      lg: {
        root: [AVATAR_RADIUS.lg, "size-7 [--avatar-inset:--spacing(0.5)]"],
        fallback: "text-xs",
      },
      xl: {
        root: [AVATAR_RADIUS.xl, "size-8 [--avatar-inset:--spacing(0.5)]"],
        fallback: "text-control",
      },
      "2xl": {
        root: [AVATAR_RADIUS["2xl"], "size-10 [--avatar-inset:--spacing(0.75)]"],
        fallback: "text-sm",
      },
      "3xl": {
        root: [AVATAR_RADIUS["3xl"], "size-12 [--avatar-inset:--spacing(1)]"],
        fallback: "text-base",
      },
    },

    /** A person is a circle. A site, workspace, tool or brand is a rounded square. */
    shape: {
      circle: { root: "rounded-full", image: "rounded-full" },
      square: { root: "rounded-(--avatar-radius)" },
    },

    /**
     * Keeps the edge of a white logo visible on a white page. On by default for squares only: a
     * photo needs no edge, and circular initials sit on a fill that already shows the shape.
     */
    outline: {
      true: { root: edgeClasses },
    },

    /**
     * Padding around the image, for a favicon or logo drawn on transparency that would otherwise
     * touch the edge. Sizes below `lg` have no room for it and draw the image edge to edge.
     */
    inset: {
      true: {
        root: "p-(--avatar-inset,0px)",
        image: "rounded-[calc(var(--avatar-radius)-var(--avatar-inset,0px))]",
      },
    },
  },

  compoundVariants: [{ shape: "circle", inset: true, class: { image: "rounded-full" } }],
})

type AvatarVariants = VariantProps<typeof avatar>
type AvatarSize = NonNullable<AvatarVariants["size"]>
type AvatarShape = NonNullable<AvatarVariants["shape"]>

/** The sizes that show one initial: below 24px, two letters would touch the edge. */
const ONE_INITIAL: AvatarSize[] = ["xs", "sm"]

interface AvatarGroupContextValue {
  size: AvatarSize
}

const AvatarGroupContext = createContext<AvatarGroupContextValue | null>(null)

type AvatarProps = Omit<AvatarPrimitive.Root.Props, "className" | "children"> &
  Omit<AvatarVariants, "size" | "shape"> & {
    className?: string

    /**
     * The image's URL. When absent, only the fallback renders.
     */
    src?: string | null

    /**
     * The person's or the thing's display name. Its initials are the default fallback.
     */
    name: string

    /**
     * 16px (`xs`) to 48px (`3xl`). Inside an `AvatarGroup` it defaults to the group's size,
     * otherwise to `md` (24px).
     */
    size?: AvatarSize

    /**
     * `circle` for a person, `square` for a site, workspace, tool or brand. Inside an `AvatarGroup` it is always `circle`.
     */
    shape?: AvatarShape

    /**
     * Replaces the initials derived from `name`.
     */
    fallback?: ReactNode

    /**
     * Names the avatar for a screen reader, for one with no visible name beside it. Without it
     * the avatar is hidden from assistive tech, since the initials would only repeat the name.
     */
    label?: string
  }

/**
 * A person's photo or a thing's logo, with initials while it loads or when there is none. One
 * size scale for both, from 16px (`xs`) to 48px (`3xl`).
 */
function Avatar({
  src,
  name,
  fallback,
  size,
  shape,
  outline,
  inset = false,
  label,
  className,
  ...props
}: AvatarProps) {
  const group = use(AvatarGroupContext)
  const resolvedSize = size ?? group?.size ?? "md"
  const resolvedShape = group ? "circle" : (shape ?? "circle")
  const styles = avatar({
    size: resolvedSize,
    shape: resolvedShape,
    outline: outline ?? resolvedShape === "square",
    inset,
  })
  const initials = getInitials(name, ONE_INITIAL.includes(resolvedSize) ? 1 : 2)

  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={styles.root({ className })}
      {...labelImage(label)}
      {...props}
    >
      {src && <AvatarPrimitive.Image src={src} alt="" className={styles.image()} />}

      <AvatarPrimitive.Fallback
        delay={src ? FALLBACK_DELAY : undefined}
        className={styles.fallback()}
      >
        {fallback ?? initials}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  )
}

// Each avatar but the last has a notch cut where the next one overlaps it (the rules in
// `styles.css`), so the gap reads on any background with no ring in the surface colour. The item's
// padding (`--avatar-gap`) is the width of that gap. Each overlaps the one before it by about 30% of
// its width. Later avatars sit on top, so the row reads in reading order.
const avatarGroup = variants({
  slots: {
    root: "isolate flex items-center",
    item: "shrink-0 rounded-full p-(--avatar-gap)",
    count: [
      "flex items-center justify-center rounded-full bg-fill font-medium text-ink-secondary tabular-nums",
      edgeClasses,
    ],
  },

  variants: {
    size: {
      xs: {
        root: "[--avatar-gap:1px] [--avatar-overlap:5px]",
        count: "h-4 min-w-4 px-0.5 text-2xs",
      },
      sm: {
        root: "[--avatar-gap:--spacing(0.5)] [--avatar-overlap:7px]",
        count: "h-5 min-w-5 px-0.5 text-2xs",
      },
      md: {
        root: "[--avatar-gap:--spacing(0.5)] [--avatar-overlap:--spacing(2)]",
        count: "h-6 min-w-6 px-1 text-2xs",
      },
      lg: {
        root: "[--avatar-gap:--spacing(0.5)] [--avatar-overlap:--spacing(2.5)]",
        count: "h-7 min-w-7 px-1 text-xs",
      },
      xl: {
        root: "[--avatar-gap:--spacing(0.5)] [--avatar-overlap:11px]",
        count: "h-8 min-w-8 px-1.5 text-control",
      },
      "2xl": {
        root: "[--avatar-gap:--spacing(0.5)] [--avatar-overlap:13px]",
        count: "h-10 min-w-10 px-2 text-sm",
      },
      "3xl": {
        root: "[--avatar-gap:--spacing(0.75)] [--avatar-overlap:--spacing(4)]",
        count: "h-12 min-w-12 px-2 text-base",
      },
    },
  },
})

type AvatarGroupProps = Omit<ComponentProps<"div">, "children"> & {
  /** The avatars, in order. Only the first `max` are drawn. */
  children: ReactNode

  /** The size of every avatar in the group. Defaults to `md` (24px). */
  size?: AvatarSize

  /** How many avatars to draw before the rest collapse into the count. Defaults to 4. */
  max?: number

  /**
   * How many there are in all, when `children` holds only the first few of a longer list. The
   * count reads the difference: 16 in all with 4 drawn is "+12".
   */
  total?: number

  /**
   * Names the whole row for a screen reader ("Used by 16 tools"). Without it the row is hidden
   * from assistive tech, as a summary of names the page already lists.
   */
  label?: string
}

/**
 * A row of overlapping avatars, then "+N" for the rest: the people on a team, the tools in a
 * category. Each avatar takes the group's size unless it sets its own, and is always a circle:
 * a favicon shows in a circle too.
 */
function AvatarGroup({
  children,
  size = "md",
  max = 4,
  total,
  label,
  className,
  ...props
}: AvatarGroupProps) {
  const styles = avatarGroup({ size })
  const avatars = Children.toArray(children).filter(isValidElement)
  const shown = avatars.slice(0, Math.max(max, 0))
  const rest = Math.max((total ?? avatars.length) - shown.length, 0)
  return (
    <div
      data-slot="avatar-group"
      className={styles.root({ className })}
      {...labelImage(label)}
      {...props}
    >
      <AvatarGroupContext value={{ size }}>
        {shown.map((child, index) => (
          <span
            key={child.key ?? index}
            data-slot="avatar-group-item"
            className={styles.item()}
            style={{ zIndex: index + 1 }}
          >
            {child}
          </span>
        ))}
      </AvatarGroupContext>

      {rest > 0 && (
        <span
          data-slot="avatar-group-item"
          className={styles.item()}
          style={{ zIndex: shown.length + 1 }}
        >
          <span className={styles.count()}>+{rest}</span>
        </span>
      )}
    </div>
  )
}

export { Avatar, AvatarGroup }
export type { AvatarGroupProps, AvatarProps, AvatarShape, AvatarSize }
