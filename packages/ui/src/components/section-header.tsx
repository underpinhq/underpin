"use client"

import { useRender } from "@base-ui/react/use-render"
import { formatNumber } from "@underpin/utils"
import {
  type ComponentProps,
  createContext,
  type ReactElement,
  type ReactNode,
  use,
  useEffect,
  useRef,
  useState,
} from "react"
import { descriptionClasses } from "../lib/classes"
import { ChevronLeftIcon } from "../lib/icons"
import { FROM_LG, useMediaQuery } from "../lib/media"
import { cn, variants, type VariantProps } from "../lib/variants"
import { Heading, type HeadingProps } from "./heading"
import { InlineAction } from "./inline-action"
import { Stack } from "./stack"

const sectionHeaderVariants = variants({
  base: "flex items-center w-full min-w-0",

  variants: {
    alignment: {
      left: "justify-between text-start",
      center: "justify-center text-center",
    },
    size: {
      page: [
        "gap-x-6 lg:gap-x-12",
        "max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3",
        "max-sm:[grid-template-areas:'back_back'_'title_actions'_'description_description'_'tabs_tabs']",
      ],
      card: "gap-y-2 gap-x-6 max-sm:flex-col max-sm:items-stretch",
      panel: "gap-y-2 gap-x-6 [&>*:first-child]:flex-auto",
      hero: "gap-y-3 gap-x-6 lg:gap-x-12",
    },
    wrap: {
      true: "flex-wrap",
      false: "flex-nowrap",
    },
    // Offset the Shell padding so rows scroll behind the header without moving the title at rest.
    sticky: {
      true: [
        "lg:sticky lg:-top-2 lg:z-30",
        "lg:-mx-6 lg:-mt-5 lg:-mb-3 lg:w-[calc(100%+--spacing(12))] lg:px-6 lg:pt-5 lg:pb-3",
        "lg:before:absolute lg:before:inset-y-0 lg:before:left-1/2 lg:before:-z-1 lg:before:w-screen lg:before:-translate-x-1/2 lg:before:bg-canvas",
        "lg:before:border-b lg:before:border-transparent lg:data-stuck:before:border-edge",
      ],
    },
    // The pinned header replaces the tabs’ divider to avoid stacking translucent borders.
    tabs: {
      true: "",
    },
  },

  compoundVariants: [
    {
      sticky: true,
      tabs: true,
      className: "lg:mb-0 lg:pb-0 lg:data-stuck:[--tabs-edge:transparent]",
    },
  ],

  defaultVariants: {
    alignment: "left",
    wrap: true,
  },
})

type SectionHeaderSize = NonNullable<VariantProps<typeof sectionHeaderVariants>["size"]>

const sectionHeaderTitles = {
  page: { size: "h3", as: "h1" },
  card: { size: "h4", as: "h2" },
  panel: { size: "h5", as: "h2" },
  hero: { size: "h2", as: "h1" },
} as const satisfies Record<SectionHeaderSize, { size: HeadingProps["size"]; as: string }>

const SectionHeaderContext = createContext<{
  size: SectionHeaderSize
  wrap: boolean
  centered: boolean
}>({
  size: "page",
  wrap: true,
  centered: false,
})

interface SectionHeaderCountProps {
  /** Shows a count beside the title. Only numbers get thousands separators. */
  count?: ReactNode
}

type SectionHeaderProps = Omit<useRender.ComponentProps<"div">, "title"> &
  SectionHeaderCountProps &
  Omit<VariantProps<typeof sectionHeaderVariants>, "wrap" | "tabs"> & {
    /** Set to `false` to keep actions beside the title. */
    wrap?: boolean
    title?: ReactNode
    description?: ReactNode
    actions?: ReactNode
    /** Link above the title, usually a `BackLink`. */
    back?: ReactNode
    leading?: ReactNode
    /**
     * Pins a page header from `lg` up. Place it first in the Shell content and use
     * `--page-header-height` to position sticky content below it.
     */
    sticky?: boolean
    /** Full-width tabs that stay with the header when pinned. */
    tabs?: ReactNode
  }

function getStickyTop(element: HTMLElement) {
  return Number.parseFloat(getComputedStyle(element).top) || 0
}

// Use the visible height for scroll padding so tabbing or following an anchor keeps the target
// below the pinned header.
function useStuck(enabled: boolean) {
  const ref = useRef<HTMLElement>(null)
  const [stuck, setStuck] = useState(false)
  const wide = useMediaQuery(FROM_LG)

  useEffect(() => {
    const element = ref.current
    if (!enabled || !wide || !element) return

    function update() {
      if (element) {
        setStuck(window.scrollY > 0 && element.getBoundingClientRect().top <= getStickyTop(element))
      }
    }

    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update, { passive: true })

    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      setStuck(false)
    }
  }, [enabled, wide])

  useEffect(() => {
    const element = ref.current
    if (!enabled || !wide || !element) return

    const root = document.documentElement

    function measure() {
      if (!element) return
      const height = `${element.offsetHeight + getStickyTop(element)}px`
      root.style.scrollPaddingTop = height
      root.style.setProperty("--page-header-height", height)
    }

    measure()
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure)
    resize?.observe(element)

    return () => {
      resize?.disconnect()
      root.style.scrollPaddingTop = ""
      root.style.removeProperty("--page-header-height")
    }
  }, [enabled, wide])

  return { ref, stuck: enabled && stuck }
}

/**
 * Groups a heading, description and actions. Omit the content props to compose `SectionHeaderBody`
 * and `SectionHeaderActions` yourself.
 */
function SectionHeader({
  className,
  alignment = "left",
  size = "page",
  wrap = true,
  title,
  description,
  actions,
  back,
  leading,
  sticky = false,
  tabs,
  children,
  render,
  ref: forwardedRef,
  ...rest
}: SectionHeaderProps) {
  const { count, ...props } = rest
  const countProps = "count" in rest ? { count } : {}
  const { ref, stuck } = useStuck(sticky)
  const element = useRender({
    render,
    ref: forwardedRef ? [ref, forwardedRef] : ref,
    defaultTagName: "div",
    props: {
      className: sectionHeaderVariants({
        alignment,
        size,
        // Tabs need their own line even when actions must stay beside the title.
        wrap: wrap || !!tabs,
        sticky,
        tabs: !!tabs,
        className,
      }),
      "data-stuck": stuck ? "" : undefined,
      children: (
        <>
          {/* Treat false and empty strings as missing slots. */}
          {/* oxlint-disable-next-line typescript/prefer-nullish-coalescing */}
          {(title || description || back || leading || actions) && (
            <SectionHeaderBody
              leading={leading}
              className={cn(alignment === "center" && "justify-center")}
            >
              {back && <SectionHeaderBack>{back}</SectionHeaderBack>}
              {title && <SectionHeaderTitle {...countProps}>{title}</SectionHeaderTitle>}
              {description && <SectionHeaderDescription>{description}</SectionHeaderDescription>}
            </SectionHeaderBody>
          )}

          {actions && <SectionHeaderActions>{actions}</SectionHeaderActions>}

          {children}

          {tabs && <div className="mt-4 min-w-0 basis-full max-sm:[grid-area:tabs]">{tabs}</div>}
        </>
      ),
      ...props,
    },
  })

  return (
    <SectionHeaderContext value={{ size, wrap, centered: alignment === "center" }}>
      {element}
    </SectionHeaderContext>
  )
}

type SectionHeaderTitleProps = HeadingProps & SectionHeaderCountProps

/**
 * Inherits its heading level and style from the header. Override them separately with `as` and
 * `size`.
 */
function SectionHeaderTitle(titleProps: SectionHeaderTitleProps) {
  const { size, as, count, children, className, ...props } = titleProps
  const context = use(SectionHeaderContext)
  const preset = sectionHeaderTitles[context.size]
  const hasCount =
    typeof count === "string" ? !!count.trim() : count != null && typeof count !== "boolean"
  // Keep custom titles mounted while a query temporarily clears its count.
  const wrapTitle = hasCount || ("count" in titleProps && typeof children === "object")

  return (
    <Heading
      size={size ?? preset.size}
      as={as ?? preset.as}
      className={cn(
        context.size === "page" && "max-sm:text-xl max-sm:[grid-area:title]",
        hasCount && "flex items-center gap-x-2.5",
        hasCount && context.wrap && "flex-wrap [&.truncate]:flex-nowrap",
        hasCount && context.centered && "justify-center",
        className,
      )}
      {...props}
    >
      {wrapTitle ? (
        <span
          className={context.wrap ? "min-w-0 wrap-anywhere [.truncate>&]:truncate" : "truncate"}
        >
          {children}
        </span>
      ) : (
        children
      )}
      {/* Keep the divider 16px tall and align the smaller digits with the title. */}
      {hasCount && (
        <span className="max-w-full shrink-0 translate-y-0.5 text-sm/4 wrap-anywhere text-ink-muted tabular-nums empty:hidden sm:border-s sm:border-edge sm:ps-2.5">
          {typeof count === "number" ? formatNumber(count) : count}
        </span>
      )}
    </Heading>
  )
}

/** Places a custom back link above the title. */
function SectionHeaderBack({ className, ...props }: ComponentProps<"div">) {
  const { size } = use(SectionHeaderContext)

  return (
    <div
      className={cn(
        "flex text-copy [&_svg]:size-3.5",
        size === "page" && "max-sm:mb-2 max-sm:[grid-area:back]",
        className,
      )}
      {...props}
    />
  )
}

interface BackLinkProps {
  /** Router link to the parent list. */
  render: ReactElement
  children: ReactNode
}

/** Adds a chevron to the parent link in a header’s `back` slot. */
function BackLink({ render, children }: BackLinkProps) {
  return (
    <InlineAction touchTarget className="gap-1" render={render}>
      <ChevronLeftIcon />
      {children}
    </InlineAction>
  )
}

type SectionHeaderBodyProps = ComponentProps<"div"> & {
  leading?: ReactNode
}

/** Groups a title and description beside an optional leading visual. */
function SectionHeaderBody({ leading, children, className, ...props }: SectionHeaderBodyProps) {
  const dissolve = use(SectionHeaderContext).size === "page" && !leading

  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 items-center gap-3",
        dissolve && "max-sm:contents",
        className,
      )}
      {...props}
    >
      {leading}
      <div className={cn("flex min-w-0 flex-col gap-1.5", dissolve && "max-sm:contents")}>
        {children}
      </div>
    </div>
  )
}

/** Wraps by default. Use `truncate` for one line. */
function SectionHeaderDescription({ className, ...props }: ComponentProps<"p">) {
  const { size } = use(SectionHeaderContext)

  return (
    <p
      className={cn(
        descriptionClasses,
        size === "page" && "max-sm:mt-2 max-sm:line-clamp-2 max-sm:[grid-area:description]",
        className,
      )}
      {...props}
    />
  )
}

/** Keeps actions visible when a long title truncates with `wrap={false}`. */
function SectionHeaderActions({ className, ...props }: ComponentProps<typeof Stack>) {
  const { size, wrap } = use(SectionHeaderContext)

  return (
    <Stack
      className={cn(
        "-my-0.5",
        !wrap && "shrink-0",
        size === "page" && "flex-nowrap gap-1.5 max-sm:[grid-area:actions]",
        className,
      )}
      {...props}
    />
  )
}

export {
  BackLink,
  SectionHeader,
  SectionHeaderTitle,
  SectionHeaderBack,
  SectionHeaderBody,
  SectionHeaderDescription,
  SectionHeaderActions,
}
