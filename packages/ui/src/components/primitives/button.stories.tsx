import { expect, fn } from "storybook/test"
import { expectTooltip } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { MoreIcon, PlusIcon, SettingsIcon } from "../../lib/icons"
import { Button } from "./button"
import { DisabledReason } from "./disabled-reason"

const meta = preview.meta({
  component: Button,
  args: { children: "Save changes", onClick: fn() },
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save changes" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
})

// Check a token value to catch a missing stylesheet in the preview.
export const CssCheck = meta.story({
  play: async ({ canvas, canvasElement }) => {
    await expect(
      getComputedStyle(document.documentElement).getPropertyValue("--color-ink"),
    ).not.toBe("")

    const probe = document.createElement("div")
    probe.style.backgroundColor = "var(--color-ink)"
    canvasElement.append(probe)
    const ink = getComputedStyle(probe).backgroundColor
    probe.remove()

    const button = canvas.getByRole("button", { name: "Save changes" })
    await expect(getComputedStyle(button).backgroundColor).toBe(ink)
  },
})

export const Secondary = meta.story({ args: { variant: "secondary" } })

export const Soft = meta.story({ args: { variant: "soft" } })

export const Ghost = meta.story({ args: { variant: "ghost" } })

export const Danger = meta.story({ args: { tone: "danger", children: "Delete site" } })

export const DangerSecondary = meta.story({
  args: { variant: "secondary", tone: "danger", children: "Delete site" },
})

export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-wrap items-center gap-2">
      <Button {...args} size="xs" />
      <Button {...args} size="sm" />
      <Button {...args} size="md" />
      <Button {...args} size="lg" />
    </div>
  ),
})

export const WithIcon = meta.story({ args: { prefix: <PlusIcon />, children: "New site" } })

export const IconOnly = meta.story({
  args: {
    variant: "secondary",
    prefix: <SettingsIcon />,
    children: undefined,
    "aria-label": "Settings",
  },
})

export const Pending = meta.story({
  args: { isPending: true },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Save changes" })
    await expect(button).toBeDisabled()
    await expect(button).toHaveAttribute("aria-busy", "true")
  },
})

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Save changes" })).toBeDisabled()
  },
})

/** Keep the hint on the button. `DisabledReason` adds the reason on focus, hover or tap. */
export const WithDisabledReason = meta.story({
  args: { disabled: true, "aria-describedby": "save-hint" },
  render: args => (
    <div className="flex flex-col items-start gap-2">
      <p id="save-hint" className="text-copy text-ink-muted">
        Changes apply right away.
      </p>
      <DisabledReason reason={args.disabled ? "No changes to save." : undefined}>
        <Button {...args} />
      </DisabledReason>
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Save changes" })
    await userEvent.tab()
    await expect(button).toHaveFocus()
    await expect(button).toHaveAttribute("aria-disabled", "true")
    await expect(button).toHaveAccessibleDescription(
      "Changes apply right away. No changes to save.",
    )
    await expectTooltip("No changes to save.")
    await userEvent.keyboard("{Enter}")
    await expect(args.onClick).not.toHaveBeenCalled()
  },
})

/** Explicit icon sizes override the button’s default. */
export const IconSizes = meta.story({
  render: args => (
    <div className="flex flex-col items-start gap-2">
      {(["xs", "sm", "md", "lg"] as const).map(size => (
        <div key={size} className="flex flex-wrap items-center gap-2">
          <Button {...args} size={size} prefix={<PlusIcon />}>
            New site
          </Button>
          <Button size={size} variant="secondary" prefix={<MoreIcon />} aria-label="More" />
          <Button size={size} prefix={<PlusIcon />} isPending>
            Adding
          </Button>
          <Button size={size} isPending>
            Saving
          </Button>
        </div>
      ))}
      <Button
        size="lg"
        prefix={<PlusIcon size={18} />}
        suffix={<SettingsIcon className="size-5" />}
      >
        Custom icons
      </Button>
    </div>
  ),
  play: async ({ canvas }) => {
    for (const name of ["New site", "More", "Adding", "Saving"]) {
      const buttons = canvas.getAllByRole("button", { name })
      await expect(buttons.map(button => button.querySelector("svg")?.clientWidth)).toEqual([
        12, 14, 14, 16,
      ])
    }
    const custom = canvas.getByRole("button", { name: "Custom icons" })
    await expect([...custom.querySelectorAll("svg")].map(icon => icon.clientWidth)).toEqual([
      18, 20,
    ])
  },
})
