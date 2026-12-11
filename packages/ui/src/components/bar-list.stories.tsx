import { sumBy } from "@underpin/utils"
import { expect, fn } from "storybook/test"
import {
  formatCurrency,
  formatNumber,
  formatPercent,
  PAGES,
  type Source,
  SOURCES,
} from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { cn } from "../lib/variants"
import { Avatar } from "./avatar"
import { BarList, type BarListRowProps, rowSpanClasses } from "./bar-list"

const TOTAL = sumBy(SOURCES, source => source.visitors)

interface RowsProps {
  rows?: Source[]
  /** The props a story adds to each row, beside its label and visitors. */
  row?: (source: Source, index: number) => Partial<BarListRowProps>
}

/** One row per source, its bar sized against the largest visitors figure in `rows`. */
function Rows({ rows = SOURCES, row }: RowsProps) {
  const max = Math.max(...rows.map(source => source.visitors))

  return rows.map((source, index) => (
    <BarList.Row
      key={index}
      label={source.name}
      value={source.visitors}
      max={max}
      format={formatNumber}
      {...row?.(source, index)}
    />
  ))
}

/** Each source's revenue, in the column after its label. */
function withRevenue(source: Source) {
  return { secondaryValue: source.revenue, secondaryFormat: formatCurrency }
}

/**
 * A ranked list composes its header, body and rows, so every story renders the parts. The
 * decorator sets a breakdown card's width.
 */
const meta = preview.meta({
  component: BarList,
  subcomponents: {
    "BarList.Header": BarList.Header,
    "BarList.Body": BarList.Body,
    "BarList.Row": BarList.Row,
    "BarList.Skeleton": BarList.Skeleton,
  },
  decorators: [Story => <div className="w-96 max-w-[calc(100vw-2rem)]">{Story()}</div>],
  globals: { backgrounds: { value: "surface" } },
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        <Rows />
      </BarList.Body>
    </BarList>
  ),
})

export const Default = meta.story()

export const ZeroValue = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        <BarList.Row label="Direct" value={810} max={1000} format={formatNumber} />
        <BarList.Row label="Social" value={1} max={1000} format={formatNumber} />
        <BarList.Row label="Referral" value={0} max={1000} format={formatNumber} />
      </BarList.Body>
    </BarList>
  ),
  play: async ({ canvas }) => {
    const zero = canvas.getByRole("row", { name: /Referral/ })
    const small = canvas.getByRole("row", { name: /Social/ })
    await expect(zero.style.getPropertyValue("--bar-min")).toBe("0px")
    await expect(small.style.getPropertyValue("--bar-min")).toBe("0.375rem")
  },
})

export const WithIcons = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        <Rows row={source => ({ icon: <Avatar size="xs" shape="square" name={source.name} /> })} />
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
        <Rows
          row={source => ({ ...withRevenue(source), secondaryClassName: "text-success-ink" })}
        />
      </BarList.Body>
    </BarList>
  ),
})

/** Further columns, for a wide list such as the full breakdown in a dialog. */
export const WithExtras = meta.story({
  decorators: [Story => <div className="w-xl max-w-[calc(100vw-2rem)]">{Story()}</div>],
  render: args => (
    <BarList {...args}>
      <BarList.Header
        secondary="Revenue"
        extras={[{ label: "Share" }, { label: "Per day" }]}
        value="Visitors"
      />
      <BarList.Body>
        <Rows
          row={source => ({
            ...withRevenue(source),
            extras: [
              { value: formatPercent(source.visitors / TOTAL) },
              { value: formatNumber(Math.round(source.visitors / 30)) },
            ],
          })}
        />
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
        <Rows row={source => ({ href: source.domain && `https://${source.domain}` })} />
      </BarList.Body>
    </BarList>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Open Google in a new tab" })).toHaveAttribute(
      "target",
      "_blank",
    )
  },
})

/** A long label truncates in a narrow list, and keeps its full text in a `title`. */
export const LongLabels = meta.story({
  decorators: [Story => <div className="w-56">{Story()}</div>],
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        <Rows rows={PAGES} />
      </BarList.Body>
    </BarList>
  ),
})

/** A click anywhere on the row filters the page by it, through a button laid over the row. */
export const ClickToFilter = meta.type<{ args: { onFilter: (name: string) => void } }>().story({
  args: { onFilter: fn() },
  render: ({ onFilter, ...args }) => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        <Rows
          row={source => ({
            overlay: (
              <button
                type="button"
                aria-label={`Filter by ${source.name}`}
                className={cn(rowSpanClasses, "z-1 rounded-md hover:bg-fill-subtle")}
                onClick={() => onFilter(source.name)}
              />
            ),
          })}
        />
      </BarList.Body>
    </BarList>
  ),
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter by Direct" }))
    await expect(args.onFilter).toHaveBeenCalledWith("Direct")
  },
})

/** Rank shares hold the bars still while the rows under them change. */
export const FixedShares = meta.story({
  render: args => (
    <BarList {...args}>
      <BarList.Header value="Visitors" />
      <BarList.Body>
        <Rows row={(_, index) => ({ share: 1 - index * 0.15 })} />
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
          {/* Each row links out, so Tab moves through the box and scrolls it. */}
          <Rows
            rows={[...SOURCES, ...SOURCES]}
            row={source => ({
              ...withRevenue(source),
              href: source.domain && `https://${source.domain}`,
            })}
          />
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
