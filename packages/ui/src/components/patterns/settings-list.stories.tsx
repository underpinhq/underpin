import { expect, fn } from "storybook/test"
import { withStoryWidth } from "../../../.storybook/decorators"
import preview from "../../../.storybook/preview"
import { SettingsIcon } from "../../lib/icons"
import { CopyInput } from "../composites/copy-input"
import { ErrorState } from "../composites/error-state"
import { RowAction } from "../composites/row-action"
import { Badge } from "../primitives/badge"
import { EmptyState } from "../primitives/empty-state"
import { SettingsList, SettingsListRow, type SettingsListRowProps } from "./settings-list"

function KeyRow({
  name,
  ...props
}: Omit<SettingsListRowProps, "name" | "actions"> & { name: string }) {
  return (
    <SettingsListRow
      {...props}
      name={name}
      actions={
        <RowAction label={`Settings for ${name}`} tooltip="Settings" icon={<SettingsIcon />} />
      }
    />
  )
}

const meta = preview.meta({
  component: SettingsList,
  subcomponents: { SettingsListRow },
  decorators: [withStoryWidth("w-160")],
  args: {
    title: "API keys",
    empty: <EmptyState variant="inline" title="No API keys yet." />,
    children: (
      <>
        <KeyRow name="Reporting" detail="Last used today" />
        <KeyRow name="Deployments" detail="Never used" />
      </>
    ),
  },
})

export const Default = meta.story({})

export const WithDetails = meta.story({
  args: {
    children: (
      <KeyRow
        leading={<SettingsIcon className="size-4" />}
        name="Northwind production reports"
        badges={<Badge size="sm">Read only</Badge>}
        detail="Last used today"
        below={<CopyInput aria-label="Key ID" value="key_northwind_reports" />}
      />
    ),
  },
})

export const Phone = WithDetails.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})

export const Loading = meta.story({ args: { children: null, loading: true } })
export const LoadingWithDetails = Loading.extend({
  args: { skeleton: { leading: true, below: true } },
})
export const Refreshing = meta.story({ args: { loading: true } })
export const Empty = meta.story({ args: { children: null } })

export const LoadError = meta.type<{ args: { onRetry: () => void } }>().story({
  name: "Error",
  args: { children: null, onRetry: fn() },
  render: ({ onRetry, ...args }) => (
    <SettingsList
      {...args}
      error={<ErrorState title="Couldn’t load API keys" onRetry={onRetry} />}
    />
  ),
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
})
