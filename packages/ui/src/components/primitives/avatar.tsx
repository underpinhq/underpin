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
import { labelImage } from "../../lib/aria"
import { variants, type VariantProps } from "../../lib/variants"

// Delay initials to avoid a flash when the photo loads quickly.
const FALLBACK_DELAY = 600

const AVATAR_RADIUS = {
  xs: "[--avatar-radius:var(--radius-xs)]",
  sm: "[--avatar-radius:var(--radius-sm)]",
  md: "[--avatar-radius:var(--radius-sm)]",
  lg: "[--avatar-radius:var(--radius-md)]",
  xl: "[--avatar-radius:var(--radius-lg)]",
  "2xl": "[--avatar-radius:var(--radius-xl)]",
  "3xl": "[--avatar-radius:var(--radius-xl)]",
}

// An outline keeps the artwork at full size.
const edgeClasses = "outline outline-edge-subtle -outline-offset-1"

// The image radius shrinks by the inset to follow the frame.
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

    shape: {
      circle: { root: "rounded-full", image: "rounded-full" },
      square: { root: "rounded-(--avatar-radius)" },
    },

    /** Defaults to `true` for square logos so white edges stay visible. */
    outline: {
      true: { root: edgeClasses },
    },

    /** Adds padding around the image at `lg` and above. */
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

// Below 24px, only one initial fits.
const ONE_INITIAL: AvatarSize[] = ["xs", "sm"]

interface AvatarGroupContextValue {
  size: AvatarSize
}

const AvatarGroupContext = createContext<AvatarGroupContextValue | null>(null)

type AvatarProps = Omit<AvatarPrimitive.Root.Props, "className" | "children"> &
  Omit<AvatarVariants, "size" | "shape"> & {
    className?: string

    /** Omit to show the fallback immediately. */
    src?: string | null

    /** Supplies the initials for the fallback. */
    name: string

    /** Defaults to the group size or `md` (24px). */
    size?: AvatarSize

    /** Use `circle` for people and `square` for logos. Groups always use circles. */
    shape?: AvatarShape

    /** Replaces the initials derived from `name`. */
    fallback?: ReactNode

    /** Provide a label if no name appears beside the avatar. Otherwise screen readers skip it. */
    label?: string
  }

/** Shows a photo or logo with initials as a fallback. */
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

// The overlap mask in `styles.css` cuts a notch for the next avatar.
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
  children: ReactNode

  /** Defaults to `md` (24px). */
  size?: AvatarSize

  /** Shows up to four avatars by default, then a count of the rest. */
  max?: number

  /** Supply the full count when `children` contains only part of the list. */
  total?: number

  /** Screen readers skip the group unless you provide a label. */
  label?: string
}

/** Overlaps avatars and shows a count for anyone who does not fit. */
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
