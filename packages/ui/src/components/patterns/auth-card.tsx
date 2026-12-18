import { useRender } from "@base-ui/react/use-render"
import type { ReactElement, ReactNode } from "react"
import { descriptionClasses, iconTileClasses } from "../../lib/classes"
import { cn } from "../../lib/variants"
import { Card, CardFooter, CardPanel } from "../primitives/card"
import { Heading } from "../primitives/heading"
import { Skeleton } from "../primitives/skeleton"

export interface AuthCardProps {
  icon?: ReactNode
  /** Use a workspace logo or avatar in place of `icon`. */
  mark?: ReactNode
  title: ReactNode
  description?: ReactNode
  /** Error from the last submission, usually a `Callout`. */
  error?: ReactNode
  /** Sign-in buttons above the form. */
  providers?: ReactNode
  children?: ReactNode
  /** Link to the next step or an alternative sign-in method. */
  footer?: ReactNode
}

/** Groups a sign-in or account recovery form with its heading, providers and errors. */
export function AuthCard({
  icon,
  mark,
  title,
  description,
  error,
  providers,
  children,
  footer,
}: AuthCardProps) {
  return (
    <Card className="w-full max-w-96 shadow-overlay">
      {/* On phones, enlarge the form controls but leave embedded buttons and code inputs alone. */}
      <CardPanel
        size="lg"
        className="flex flex-col gap-6 max-md:[&_button:is([type=submit],.h-control,.h-9):not(.aspect-square)]:h-10 max-md:[&_input.bg-field:not([type=hidden])]:h-10"
      >
        <header className="flex flex-col items-center gap-4 text-center">
          {icon && <div className={cn(iconTileClasses, "size-10")}>{icon}</div>}
          {mark}

          <div className="flex flex-col gap-1">
            <Heading size="h4" as="h1">
              {title}
            </Heading>
            {description && <p className={descriptionClasses}>{description}</p>}
          </div>
        </header>

        {error}
        {providers}
        {children}
      </CardPanel>

      {footer && (
        <CardFooter
          render={<p />}
          className={cn(
            descriptionClasses,
            "block px-6 text-center md:px-8 *:font-medium *:text-ink *:no-underline *:hover:underline",
          )}
        >
          {footer}
        </CardFooter>
      )}
    </Card>
  )
}

export interface AuthCardSkeletonProps {
  /** Pass `false` if the loaded card has no mark or icon. */
  mark?: boolean
}

/** Reserves space for an `AuthCard` while it loads. */
export function AuthCardSkeleton({ mark = true }: AuthCardSkeletonProps) {
  return (
    <AuthCard
      mark={mark && <Skeleton className="size-10 rounded-full" />}
      // The skeleton is hidden from screen readers, so the heading needs a label.
      title={
        <>
          <Skeleton render={<span />} className="inline-block h-5 w-44 align-middle" />
          <span className="sr-only">Loading…</span>
        </>
      }
      description={
        <>
          <Skeleton render={<span />} className="inline-block h-3 w-72 max-w-full align-middle" />
          <br />
          <Skeleton render={<span />} className="inline-block h-3 w-52 max-w-full align-middle" />
        </>
      }
    >
      <Skeleton className="h-control max-md:h-10" />
    </AuthCard>
  )
}

export interface AuthPageProps {
  logo: ReactNode
  /** Use absolute positioning to place artwork behind the logo and card. */
  background?: ReactNode
  children: ReactNode
  /** Defaults to `<main id="main">`. Pass `<div />` if the layout already has a main landmark. */
  render?: ReactElement
}

/** Keeps the logo and card in place as users move between sign-in steps. */
export function AuthPage({ logo, background, children, render }: AuthPageProps) {
  const column = useRender({
    render,
    defaultTagName: "main",
    props: {
      id: render ? undefined : "main",
      className: "relative flex flex-col items-center gap-6 px-4 pt-6 pb-6 md:px-6 md:pt-24",
      children,
    },
  })

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="relative flex justify-center px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-6">
        {background}
        <div className="relative flex">{logo}</div>
      </header>

      {column}
    </div>
  )
}
