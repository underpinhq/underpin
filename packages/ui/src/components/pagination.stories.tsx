import type { ComponentProps } from "react"
import { expect, fn, screen, waitFor } from "storybook/test"
import { formatNumber } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { Pagination, PaginationInfinite } from "./pagination"

/** The band sits under a table's rows, so each story gives it a table's width and card. */
const meta = preview.meta({
  component: Pagination,
  subcomponents: { PaginationInfinite },
  args: {
    page: 2,
    pageCount: 49,
    perPage: 25,
    total: 1_204,
    format: formatNumber,
    onPageChange: fn(),
    onPerPageChange: fn(),
  },
  parameters: { layout: "padded" },
  decorators: [
    Story => (
      <div className="mx-auto w-full max-w-180 overflow-clip rounded-lg border bg-surface">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText("Showing", { exact: false })).toHaveTextContent(
      "Showing 26–50 of 1,204",
    )
    await userEvent.click(canvas.getByRole("button", { name: "Next page" }))
    await expect(args.onPageChange).toHaveBeenCalledWith(3)
  },
})

/** The arrows follow the reading direction, including the pair shown on a phone. */
export const RightToLeft = meta.story({
  decorators: [
    Story => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const next = canvas.getByRole("button", { name: "Next page" })
    const previous = canvas.getByRole("button", { name: "Previous page" })
    await expect(next.getBoundingClientRect().left).toBeLessThan(
      previous.getBoundingClientRect().left,
    )
    await expect(next.getBoundingClientRect().left).toBeGreaterThanOrEqual(0)
  },
})

export const FirstPage = meta.story({
  args: { page: 1 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Previous page" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "First page" })).toBeDisabled()
  },
})

export const LastPage = meta.story({
  args: { page: 49 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Next page" })).toBeDisabled()
  },
})

export const PerPage = meta.story({
  args: { perPageOptions: [10, 25, 50] },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Per page" }))
    const option = await screen.findByRole("option", { name: "50" })
    await waitFor(() => expect(option).toBeVisible())
    await userEvent.click(option)
    await expect(args.onPerPageChange).toHaveBeenCalledWith(50)
  },
})

/** One page keeps the count and drops the page controls. */
export const SinglePage = meta.story({ args: { page: 1, pageCount: 1, total: 17 } })

/** While a page loads, every control is disabled. */
export const Loading = meta.story({
  args: { loading: true, perPageOptions: [10, 25, 50] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Next page" })).toBeDisabled()
  },
})

/** A phone drops "Showing", the per-page select and the first and last buttons. */
export const Phone = meta.story({
  args: { perPageOptions: [10, 25, 50] },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    const next = canvas.getByRole("button", { name: "Next page" })
    await expect(next.getBoundingClientRect().right).toBeLessThanOrEqual(
      canvasElement.getBoundingClientRect().right,
    )
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth)
  },
})

/** `PaginationInfinite` takes its own props, so its stories are typed by them. */
const infinite = meta.type<{ args: ComponentProps<typeof PaginationInfinite> }>()

/** The band of a table that loads as it scrolls, while the next batch loads. */
export const Infinite = infinite.story({
  args: { count: "120 of 4,300 events", hasMore: true, loading: true, onLoadMore: fn() },
  render: ({ count, hasMore, loading, onLoadMore }) => (
    <PaginationInfinite count={count} hasMore={hasMore} loading={loading} onLoadMore={onLoadMore} />
  ),
})

/** Every batch is in. */
export const InfiniteEnd = Infinite.extend({
  args: { count: "4,300 events", hasMore: false, loading: false },
})
