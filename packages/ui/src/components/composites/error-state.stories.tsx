import { expect, fn } from "storybook/test"
import { withStoryWidth } from "../../../.storybook/decorators"
import preview from "../../../.storybook/preview"
import { ErrorState, TableErrorState } from "./error-state"
import { Table, type TableColumn, TableBody, TableHead, TableHeader } from "./table"

const COLUMNS: TableColumn[] = [{ width: "minmax(0,1fr)" }, { width: "6rem" }, { width: "8rem" }]

const meta = preview.meta({
  component: ErrorState,
  subcomponents: { TableErrorState },
  args: { onRetry: fn() },
  globals: { backgrounds: { value: "surface" } },
  decorators: [withStoryWidth("w-120")],
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
})

export const WithoutRetry = meta.story({ args: { onRetry: undefined } })

export const CustomText = meta.story({
  args: { title: "Couldn’t load the visitors", retryLabel: "Load again" },
})

/** Use the page variant in a route error boundary. Screen readers announce it as an alert. */
export const Page = meta.story({
  args: {
    variant: "page",
    description: "The page hit an error while loading. Try again, or come back in a minute.",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Something went wrong")
  },
})

/** Keep column headings in place when rows fail to load. */
export const InTable = meta.story({
  parameters: { controls: { include: ["onRetry"] } },
  globals: { backgrounds: { value: "canvas" } },
  render: args => (
    <Table columns={COLUMNS}>
      <TableHeader>
        <TableHead>Site</TableHead>
        <TableHead>Plan</TableHead>
        <TableHead align="end">Visitors</TableHead>
      </TableHeader>
      <TableBody>
        <TableErrorState
          description="The server did not answer."
          onRetry={() => args.onRetry?.()}
        />
      </TableBody>
    </Table>
  ),
})
