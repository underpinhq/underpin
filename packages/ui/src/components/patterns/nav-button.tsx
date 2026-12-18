import type { ComponentProps, ReactNode } from "react"
import { cn, type VariantProps } from "../../lib/variants"
import { navItem } from "../composites/nav"
import { Avatar, type AvatarShape } from "../primitives/avatar"
import { Button } from "../primitives/button"
import { Skeleton } from "../primitives/skeleton"

type NavButtonVariant = Exclude<NonNullable<VariantProps<typeof navItem>["variant"]>, "link">

type NavButtonShellProps = Omit<ComponentProps<typeof Button>, "variant"> & {
  leading: ReactNode
  variant?: NavButtonVariant
}

/** Aligns a leading icon with avatars in other navigation rows. */
function NavButtonShell({
  leading,
  variant = "flat",
  children,
  className,
  ...props
}: NavButtonShellProps) {
  return (
    <Button
      size={variant === "outline" ? "md" : "sm"}
      variant="ghost"
      bordered={variant === "outline"}
      prefix={
        <span className="flex size-5 items-center justify-center [&>svg]:size-4">{leading}</span>
      }
      className={navItem({ variant, className })}
      {...props}
    >
      <span className="font-medium text-control">{children}</span>
    </Button>
  )
}

type NavButtonProps = NavButtonShellProps & {
  /** Supplies the avatar's initials. */
  label: string
  avatar?: string

  /** Defaults to `circle` for accounts. Use `square` for sites or workspaces. */
  avatarShape?: AvatarShape
}

/** Use as a trigger for account or workspace menus in the sidebar. */
function NavButton({
  avatar,
  avatarShape,
  label,
  ...props
}: Omit<NavButtonProps, "leading" | "children">) {
  return (
    <NavButtonShell
      leading={<Avatar size="sm" shape={avatarShape} src={avatar} name={label} />}
      {...props}
    >
      {label}
    </NavButtonShell>
  )
}

type NavButtonSkeletonProps = Omit<NavButtonShellProps, "leading" | "children"> &
  Pick<NavButtonProps, "avatarShape">

function NavButtonSkeleton({ variant, avatarShape = "circle", ...props }: NavButtonSkeletonProps) {
  return (
    <NavButtonShell
      disabled
      aria-label="Loading…"
      variant={variant}
      leading={
        <Skeleton
          className={cn("size-5", avatarShape === "circle" ? "rounded-full" : "rounded-sm")}
        />
      }
      {...props}
    >
      <Skeleton className="w-28">&nbsp;</Skeleton>
    </NavButtonShell>
  )
}

type NavIdentityProps = ComponentProps<"div"> & {
  name: ReactNode

  detail: ReactNode
}

/** Pairs a name with an email address or workspace slug in a navigation menu. */
function NavIdentity({ name, detail, className, ...props }: NavIdentityProps) {
  return (
    <div className={cn("flex min-w-0 flex-col", className)} {...props}>
      <span className="truncate font-medium text-control">{name}</span>
      <span className="truncate text-ink-muted text-xs">{detail}</span>
    </div>
  )
}

export { NavButton, NavButtonShell, NavButtonSkeleton, NavIdentity }
