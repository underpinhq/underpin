import type { ComponentProps } from "react"
import { variants, type VariantProps } from "../lib/variants"
import { Favicon } from "./favicon"

export interface FaviconStackItem {
  /** The icon's URL, as `Favicon` takes it. */
  src?: string | null

  /** The site's name or hostname, for the letter that stands in while the icon loads. */
  name: string
}

// Each icon is ringed in the surface colour, 1.5px outside its box, so where it overlaps the one
// before it the gap reads on any card. Later icons sit on top, so the row reads left to right.
const faviconStack = variants({
  slots: {
    root: "inline-flex items-center gap-1.5",
    icons: "flex items-center",
    icon: "outline-[1.5px] outline-surface outline-solid",
    count: "text-xs text-ink-muted tabular-nums",
  },

  variants: {
    size: {
      sm: { icons: "-space-x-1" },
      md: { icons: "-space-x-1.5" },
    },
  },

  defaultVariants: {
    size: "sm",
  },
})

type FaviconStackProps = Omit<ComponentProps<"span">, "children"> &
  VariantProps<typeof faviconStack> & {
    /** The sites to show, in order. Only the first `max` are drawn. */
    items: FaviconStackItem[]

    /** How many icons to draw before the rest collapse into the count. */
    max?: number

    /**
     * How many sites there are in all, when `items` holds only the first few of a longer list.
     * The count reads the difference: 16 in all with 4 drawn is "+12".
     */
    total?: number

    /**
     * Names the whole row for a screen reader ("Used by 16 tools"). Without it the row is hidden
     * from assistive tech, as a summary of names the page already lists.
     */
    label?: string
  }

/**
 * A row of overlapping favicons with a "+N" count for the rest: the tools in a category, the
 * sites behind a tag. Four at most by default, at 16px (`sm`) or 20px (`md`).
 */
export function FaviconStack({
  items,
  max = 4,
  total = items.length,
  label,
  size,
  className,
  ...props
}: FaviconStackProps) {
  const styles = faviconStack({ size })
  const shown = items.slice(0, Math.max(max, 0))
  const rest = Math.max(total - shown.length, 0)
  const named = label ? ({ role: "img", "aria-label": label } as const) : { "aria-hidden": true }

  return (
    <span className={styles.root({ className })} {...named} {...props}>
      {shown.length > 0 && (
        <span className={styles.icons()}>
          {shown.map((item, index) => (
            <Favicon
              // A list of sites may repeat a name (two pages of one site), so the index keeps
              // each key unique; the order never changes under a rendered stack.
              key={`${index}-${item.name}`}
              src={item.src}
              name={item.name}
              size={size ?? "sm"}
              className={styles.icon()}
            />
          ))}
        </span>
      )}

      {rest > 0 && <span className={styles.count()}>+{rest}</span>}
    </span>
  )
}
