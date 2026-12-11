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
  },
  decorators: [
    Story => (
      <div className="w-180 max-w-full overflow-clip rounded-lg border bg-surface">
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
  args: { perPageOptions: [10, 25, 50], onPerPageChange: fn() },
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
  args: { loading: true, perPageOptions: [10, 25, 50], onPerPageChange: fn() },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Next page" })).toBeDisabled()
  },
})

/** A phone drops "Showing", the per-page select and the first and last buttons. */
export const Phone = meta.story({
  args: { perPageOptions: [10, 25, 50], onPerPageChange: fn() },
  globals: { viewport: { value: "mobile1", isRotated: false } },
})

/** The band of a table that loads as it scrolls, while the next batch loads. */
export const Infinite = meta.story({
  render: () => (
    <PaginationInfinite count="120 of 4,300 events" hasMore loading onLoadMore={fn()} />
  ),
})

/** Every batch is in. */
export const InfiniteEnd = meta.story({
  render: () => (
    <PaginationInfinite count="4,300 events" hasMore={false} loading={false} onLoadMore={fn()} />
  ),
})
