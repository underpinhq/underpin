import { expect, fn } from "storybook/test"
import {
  formatCurrency,
  formatNumber,
  formatPercent,
  PAGES,
  SOURCES,
} from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { cn } from "../lib/variants"
import { Avatar } from "./avatar"
import { BarList, rowSpanClasses } from "./bar-list"

const MAX = Math.max(...SOURCES.map(source => source.visitors))
const TOTAL = SOURCES.reduce((sum, source) => sum + source.visitors, 0)

/** What a row's click-to-filter button calls. */
const onFilter = fn()

/**
 * A ranked list composes its header, body and rows, so every story renders the parts. The width
 * is a breakdown card's.
 */
const meta = preview.meta({
  component: BarList,
  subcomponents: {
    "BarList.Header": BarList.Header,
    "BarList.Body": BarList.Body,
    "BarList.Row": BarList.Row,
    "BarList.Skeleton": BarList.Skeleton,
  },
  decorators: [Story => <div className="w-96">{Story()}</div>],
  globals: { backgrounds: { value: "surface" } },
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        {SOURCES.map(source => (
          <BarList.Row
            key={source.name}
            label={source.name}
            value={source.visitors}
            max={MAX}
            format={formatNumber}
          />
        ))}
      </BarList.Body>
    </BarList>
  ),
})

export const Default = meta.story()

export const WithIcons = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        {SOURCES.map(source => (
          <BarList.Row
            key={source.name}
            icon={<Avatar size="xs" shape="square" name={source.name} />}
            label={source.name}
            value={source.visitors}
            max={MAX}
            format={formatNumber}
          />
        ))}
      </BarList.Body>
    </BarList>
  ),
})

/** The figure that leads the row, revenue here, in the column right after the label. */
export const WithSecondary = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header secondary="Revenue" value="Visitors" />
      <BarList.Body>
        {SOURCES.map(source => (
          <BarList.Row
            key={source.name}
            label={source.name}
            value={source.visitors}
            max={MAX}
            format={formatNumber}
            secondaryValue={source.revenue}
            secondaryFormat={formatCurrency}
            secondaryClassName="text-success-ink"
          />
        ))}
      </BarList.Body>
    </BarList>
  ),
})

/** Further columns, for a wide list such as the full breakdown in a dialog. */
export const WithExtras = meta.story({
  decorators: [Story => <div className="w-xl">{Story()}</div>],
  render: args => (
    <BarList {...args}>
      <BarList.Header
        secondary="Revenue"
        extras={[{ label: "Share" }, { label: "Per day" }]}
        value="Visitors"
      />
      <BarList.Body>
        {SOURCES.map(source => (
          <BarList.Row
            key={source.name}
            label={source.name}
            value={source.visitors}
            max={MAX}
            format={formatNumber}
            secondaryValue={source.revenue}
            secondaryFormat={formatCurrency}
            extras={[
              { value: formatPercent(source.visitors / TOTAL) },
              { value: formatNumber(Math.round(source.visitors / 30)) },
            ]}
          />
        ))}
      </BarList.Body>
    </BarList>
  ),
})

/** A row that links out carries the link on an arrow beside its label. */
export const WithLinks = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        {SOURCES.map(source => (
          <BarList.Row
            key={source.name}
            label={source.name}
            value={source.visitors}
            max={MAX}
            format={formatNumber}
            href={source.domain && `https://${source.domain}`}
          />
        ))}
      </BarList.Body>
    </BarList>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Open Google in a new tab" })).toHaveAttribute(
      "href",
      "https://google.com",
    )
  },
})

/** A long label truncates, and keeps its full text in a `title`. */
export const LongLabels = meta.story({
  render: args => {
    const max = Math.max(...PAGES.map(page => page.visitors))

    return (
      <BarList {...args}>
        <BarList.Header value="Visitors" />
        <BarList.Body>
          {PAGES.map(page => (
            <BarList.Row
              key={page.name}
              label={page.name}
              value={page.visitors}
              max={max}
              format={formatNumber}
            />
          ))}
        </BarList.Body>
      </BarList>
    )
  },
})

/** A click anywhere on the row filters the page by it, through a button laid over the row. */
export const ClickToFilter = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        {SOURCES.map(source => (
          <BarList.Row
            key={source.name}
            label={source.name}
            value={source.visitors}
            max={MAX}
            format={formatNumber}
            overlay={
              <button
                type="button"
                aria-label={`Filter by ${source.name}`}
                className={cn(rowSpanClasses, "z-1 rounded-md hover:bg-fill-subtle")}
                onClick={() => onFilter(source.name)}
              />
            }
          />
        ))}
      </BarList.Body>
    </BarList>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter by Direct" }))
    await expect(onFilter).toHaveBeenCalledWith("Direct")
  },
})

/** Rank shares hold the bars still while the rows under them change. */
export const FixedShares = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        {SOURCES.map((source, index) => (
          <BarList.Row
            key={source.name}
            label={source.name}
            value={source.visitors}
            max={MAX}
            share={1 - index * 0.15}
            format={formatNumber}
          />
        ))}
      </BarList.Body>
    </BarList>
  ),
})

/** The names stay pinned over a list long enough to scroll. */
export const StickyHeader = meta.story({
  render: args => (
    <div className="h-48 overflow-y-auto px-2">
      <BarList {...args}>
        <BarList.Header sticky secondary="Revenue" value="Visitors" />
        <BarList.Body>
          {[...SOURCES, ...SOURCES].map((source, index) => (
            <BarList.Row
              key={index}
              label={source.name}
              value={source.visitors}
              max={MAX}
              format={formatNumber}
              secondaryValue={source.revenue}
              secondaryFormat={formatCurrency}
            />
          ))}
        </BarList.Body>
      </BarList>
    </div>
  ),
})

export const Loading = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header secondary="Revenue" value="Visitors" />
      <BarList.Skeleton columns={3} />
    </BarList>
  ),
})
