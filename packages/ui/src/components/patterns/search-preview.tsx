import type { ComponentProps, ReactNode } from "react"
import { variants } from "../../lib/variants"
import { Favicon } from "../primitives/favicon"

function decodeSegment(segment: string) {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/** Formats an absolute URL as a host and path breadcrumb. Returns other strings unchanged. */
export function formatSearchUrl(url: string) {
  if (!URL.canParse(url)) return url

  const { hostname, pathname } = new URL(url)
  const segments = pathname.split("/").filter(Boolean).map(decodeSegment)

  return [hostname.replace(/^www\./i, ""), ...segments].join(" › ")
}

const searchPreview = variants({
  slots: {
    root: "flex min-w-0 flex-col gap-1.5 rounded-lg border bg-surface p-4",
    site: "flex min-w-0 items-center gap-2 pb-0.5",
    siteText: "flex min-w-0 flex-col text-xs",
    siteName: "truncate font-medium text-ink",
    url: "truncate text-ink-muted",
    title: "truncate font-display text-base font-medium tracking-micro text-brand-ink",
    description: "line-clamp-2 text-copy text-ink-secondary",
  },
})

type SearchPreviewProps = Omit<ComponentProps<"div">, "title"> & {
  site: string
  /** Falls back to the first letter of the site name. */
  favicon?: string | null
  /** Absolute URLs appear as breadcrumbs. */
  url: string
  title: ReactNode
  description?: ReactNode
}

/** Previews a search result with one line for the title and two for the description. */
export function SearchPreview({
  site,
  favicon,
  url,
  title,
  description,
  className,
  ...props
}: SearchPreviewProps) {
  const styles = searchPreview()

  return (
    <div className={styles.root({ className })} {...props}>
      <div className={styles.site()}>
        <Favicon src={favicon} name={site} size="sm" />

        <div className={styles.siteText()}>
          <span className={styles.siteName()}>{site}</span>
          <span className={styles.url()}>{formatSearchUrl(url)}</span>
        </div>
      </div>

      <p className={styles.title()}>{title}</p>
      {description && <p className={styles.description()}>{description}</p>}
    </div>
  )
}
