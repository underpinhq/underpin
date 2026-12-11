import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { ErrorState, TableErrorState } from "./error-state"
import { Table, type TableColumn, TableBody, TableHead, TableHeader } from "./table"

const COLUMNS: TableColumn[] = [{ width: "minmax(0,1fr)" }, { width: "6rem" }, { width: "8rem" }]

const meta = preview.meta({
  component: ErrorState,
  subcomponents: { TableErrorState },
  args: { onRetry: fn() },
  // Each state takes the place of a card's content, so it sits on the card's ground.
  globals: { backgrounds: { value: "surface" } },
  decorators: [
    Story => (
      <div className="w-120 max-w-[calc(100vw-2rem)]">
        <Story />
      </div>
    ),
  ],
})

/** A card that could not load its data: one muted line and a retry. */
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

/** A route that failed to render, for an app's router error boundary. It is an alert. */
export const Page = meta.story({
  args: {
    variant: "page",
    description: "The page hit an error while loading. Try again, or come back in a minute.",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Something went wrong")
  },
})

/** In a table, under its column names, in place of the rows. */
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
