import type { ComponentProps, ReactNode } from "react"
import { variants } from "../lib/variants"
import { Favicon } from "./favicon"

/**
 * A page's URL as a search result shows it: the host, then each path segment after a `›`, with
 * the scheme, a leading `www.`, the query and the hash left out.
 * "https://www.dirstarter.com/categories/design-tools?page=2" reads
 * "dirstarter.com › categories › design-tools". Text that is not an absolute URL comes back as
 * it was given.
 */
export function formatSearchUrl(url: string) {
  if (!URL.canParse(url)) return url

  const { hostname, pathname } = new URL(url)
  const segments = pathname.split("/").filter(Boolean).map(decodeSegment)

  return [hostname.replace(/^www\./i, ""), ...segments].join(" › ")
}

function decodeSegment(segment: string) {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

const searchPreview = variants({
  slots: {
    root: "flex min-w-0 flex-col gap-1.5 rounded-lg border bg-surface p-4",
    site: "flex min-w-0 items-center gap-2 pb-0.5",
    siteText: "flex min-w-0 flex-col text-xs",
    siteName: "truncate font-medium text-ink",
    url: "truncate text-ink-muted",
    // One line for the title and two for the description, close to where search engines cut them.
    title: "truncate font-display text-base font-medium tracking-micro text-brand-ink",
    description: "line-clamp-2 text-copy text-ink-secondary",
  },
})

type SearchPreviewProps = Omit<ComponentProps<"div">, "title"> & {
  /** The site's name, shown above the URL. */
  site: string

  /** The site's icon URL, as `Favicon` takes it. Without it the site's first letter shows. */
  favicon?: string | null

  /** The page's URL. An absolute URL reads as a breadcrumb, through `formatSearchUrl`. */
  url: string

  /** The page's meta title. */
  title: ReactNode

  /** The page's meta description. */
  description?: ReactNode
}

/**
 * How a page will look in search results, built from its meta title, description and URL: put it
 * under the SEO fields of a form so editors see the result as they type. The title stops after
 * one line and the description after two. It fills the width it is given.
 */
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
        <Favicon src={favicon} name={site} size="md" />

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
