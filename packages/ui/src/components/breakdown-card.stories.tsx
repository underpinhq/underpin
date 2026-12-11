import { useState } from "react"
import { expect, fn } from "storybook/test"
import { StoryLink } from "../../.storybook/components"
import { formatNumber, PAGES, type Source, SOURCES } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { ArrowUpRightIcon, MoreIcon } from "../lib/icons"
import { BarList } from "./bar-list"
import { BreakdownCard, type BreakdownCardProps } from "./breakdown-card"
import {
  BreakdownCardTab,
  BreakdownCardTabs,
  BreakdownPanelContext,
  useBreakdownPanel,
} from "./breakdown-card-tabs"
import { Button } from "./button"
import { EmptyState } from "./empty-state"
import { ErrorState } from "./error-state"
import { InlineAction } from "./inline-action"
import { ViewPicker } from "./view-picker"

/** The ranked rows a breakdown card holds. */
function Rows({ rows }: { rows: Source[] }) {
  const max = Math.max(...rows.map(row => row.visitors))

  return (
    <BarList>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        {rows.map(row => (
          <BarList.Row
            key={row.name}
            label={row.name}
            value={row.visitors}
            max={max}
            format={formatNumber}
          />
        ))}
      </BarList.Body>
    </BarList>
  )
}

const VIEWS = [
  { value: "sources", label: "Sources" },
  { value: "pages", label: "Pages" },
] as const

/** Views enough to overflow a phone-width tab row. */
const MANY_VIEWS = [
  { value: "sources", label: "Sources" },
  { value: "pages", label: "Pages" },
  { value: "countries", label: "Countries" },
  { value: "devices", label: "Devices" },
] as const

interface TabbedCardProps extends BreakdownCardProps {
  views?: readonly { value: string; label: string }[]
  /** Adds a last tab that acts on its own, as one that opens a menu of further views does. */
  onMore?: () => void
  scroll?: boolean
}

/**
 * A card whose tab row switches its body, as a dashboard's breakdown does: the tabs name the
 * body as the panel they control.
 */
function TabbedCard({ views = VIEWS, onMore, scroll, ...props }: TabbedCardProps) {
  const [view, setView] = useState("sources")
  const panel = useBreakdownPanel()

  return (
    <BreakdownPanelContext value={panel.id}>
      <BreakdownCard
        {...props}
        actions={
          <BreakdownCardTabs
            aria-label="Traffic"
            options={views}
            value={view}
            onChange={setView}
            scroll={scroll}
          >
            {onMore && (
              <BreakdownCardTab value="more" selected={false} onClick={onMore}>
                More
              </BreakdownCardTab>
            )}
          </BreakdownCardTabs>
        }
      >
        <div {...panel.props}>
          <Rows rows={view === "pages" ? PAGES : SOURCES} />
        </div>
      </BreakdownCard>
    </BreakdownPanelContext>
  )
}

/** The decorator sets the width of a dashboard's half-width column. */
const meta = preview.meta({
  component: BreakdownCard,
  subcomponents: { BreakdownCardTabs, BreakdownCardTab },
  args: { title: "Top sources", children: <Rows rows={SOURCES} /> },
  decorators: [Story => <div className="w-md max-w-[calc(100vw-2rem)]">{Story()}</div>],
})

export const Default = meta.story()

export const WithDescription = meta.story({
  args: { description: "Where this month’s visitors came from." },
})

export const WithActions = meta.story({
  args: {
    actions: <Button variant="ghost" size="sm" prefix={<MoreIcon />} aria-label="More options" />,
  },
})

/** The tab row in the header switches the body between views. */
export const WithTabs = meta.story({
  args: { title: "Traffic" },
  render: args => <TabbedCard {...args} />,
  play: async ({ canvas, userEvent }) => {
    const pages = canvas.getByRole("tab", { name: "Pages" })
    await userEvent.click(pages)
    await expect(pages).toHaveAttribute("aria-selected", "true")
    await expect(canvas.getByRole("tabpanel", { name: "Pages" })).toHaveTextContent("/pricing")
  },
})

/**
 * A tab after the views that acts on its own, through `BreakdownCardTab`, which ties it to the
 * panel the row switches.
 */
export const WithTabMenu = meta
  .type<{ args: { onMore: () => void; scroll?: boolean; views?: TabbedCardProps["views"] } }>()
  .story({
    args: { title: "Traffic", onMore: fn() },
    render: args => <TabbedCard {...args} />,
    play: async ({ args, canvas, userEvent }) => {
      await userEvent.click(canvas.getByRole("tab", { name: "More" }))
      await expect(args.onMore).toHaveBeenCalledOnce()
      await expect(canvas.getByRole("tab", { name: "Sources" })).toHaveAttribute(
        "aria-selected",
        "true",
      )
    },
  })

/** On a phone a `scroll` row slides sideways instead of wrapping under the title. */
export const ScrollingTabs = WithTabMenu.extend({
  args: { scroll: true, views: MANY_VIEWS },
  decorators: [Story => <div className="w-72">{Story()}</div>],
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: undefined,
})

/** A view switcher pinned to the top of the body, through the card's own `tabs`. */
export const WithBodyTabs = meta.story({
  render: function Render(args) {
    const [view, setView] = useState<"sources" | "pages">("sources")

    return (
      <BreakdownCard
        {...args}
        tabs={
          <ViewPicker
            aria-label="Breakdown"
            size="sm"
            value={view}
            defaultValue="sources"
            options={[...VIEWS]}
            onChange={next => setView(next ?? "sources")}
          />
        }
      >
        <Rows rows={view === "sources" ? SOURCES : PAGES} />
      </BreakdownCard>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const pages = canvas.getByRole("radio", { name: "Pages" })
    await userEvent.click(pages)
    await expect(pages).toBeChecked()
    await expect(canvas.getByRole("cell", { name: "/pricing" })).toBeInTheDocument()
  },
})

export const WithFooter = meta.story({
  args: {
    footer: (
      <InlineAction render={<StoryLink href="#sources" />} className="gap-1">
        Details
        <ArrowUpRightIcon />
      </InlineAction>
    ),
  },
})

/** A body that draws its own edges takes no padding. */
export const Flush = meta.story({
  args: {
    flush: true,
    children: (
      <ul className="divide-y">
        {SOURCES.slice(0, 4).map(source => (
          <li key={source.name} className="flex justify-between px-4 py-2.5 text-sm md:px-5">
            {source.name}
            <span className="text-ink-muted tabular-nums">{formatNumber(source.visitors)}</span>
          </li>
        ))}
      </ul>
    ),
  },
})

export const Loading = meta.story({
  args: {
    children: (
      <BarList>
        <BarList.Header value="Visitors" />
        <BarList.Skeleton />
      </BarList>
    ),
  },
})

export const Empty = meta.story({
  args: { children: <EmptyState size="sm" title="No visitors in this range" /> },
})

export const LoadError = meta.type<{ args: { onRetry: () => void } }>().story({
  name: "Error",
  args: { onRetry: fn() },
  render: ({ onRetry, ...args }) => (
    <BreakdownCard {...args}>
      <ErrorState onRetry={onRetry} />
    </BreakdownCard>
  ),
})
