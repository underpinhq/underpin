import { type ComponentProps, useState } from "react"
import { expect, fn } from "storybook/test"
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

type View = (typeof VIEWS)[number]["value"]

/**
 * A card whose tab row switches its body, as a dashboard's breakdown does: the tabs name the
 * body as the panel they control.
 */
function TabbedCard(props: BreakdownCardProps) {
  const [view, setView] = useState<View>("sources")
  const panel = useBreakdownPanel()

  return (
    <BreakdownPanelContext value={panel.id}>
      <BreakdownCard
        {...props}
        actions={
          <BreakdownCardTabs aria-label="Traffic" options={VIEWS} value={view} onChange={setView} />
        }
      >
        <div {...panel.props}>
          <Rows rows={view === "sources" ? SOURCES : PAGES} />
        </div>
      </BreakdownCard>
    </BreakdownPanelContext>
  )
}

/** A plain link, for the `render` slot that takes a link element. */
function HashLink(props: ComponentProps<"a">) {
  return <a {...props} />
}

/** The width of a dashboard's half-width column. */
const meta = preview.meta({
  component: BreakdownCard,
  subcomponents: { BreakdownCardTabs, BreakdownCardTab },
  args: { title: "Top sources", children: <Rows rows={SOURCES} /> },
  decorators: [Story => <div className="w-md">{Story()}</div>],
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

export const WithFooter = meta.story({
  args: {
    footer: (
      <InlineAction render={<HashLink href="#sources" />} className="gap-1">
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

export const LoadError = meta.story({
  name: "Error",
  args: { children: <ErrorState onRetry={fn()} /> },
})
