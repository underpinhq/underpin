import preview from "../../.storybook/preview"
import { Skeleton } from "./skeleton"

const meta = preview.meta({
  component: Skeleton,
  args: { className: "h-4 w-48" },
})

export const Default = meta.story()

/** A row of a list while it loads: an icon, a title and a figure. */
export const Row = meta.story({
  render: () => (
    <div aria-busy className="flex w-80 items-center gap-3">
      <Skeleton className="size-7 rounded-md" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-3.5 w-12" />
    </div>
  ),
})

/** Inside a paragraph, as a `span`. */
export const Inline = meta.story({
  render: () => (
    <p aria-busy className="text-copy text-ink-secondary">
      Your site had <Skeleton render={<span />} className="inline-block h-3 w-10 align-middle" />{" "}
      visitors this week.
    </p>
  ),
})
