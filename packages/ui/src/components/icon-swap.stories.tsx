import { useState } from "react"
import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { CheckIcon, CopyIcon, MoonIcon, SunIcon } from "../lib/icons"
import { Button } from "./button"
import { IconSwap } from "./icon-swap"

const meta = preview.meta({
  component: IconSwap<"idle" | "done">,
  args: {
    value: "idle",
    marks: {
      idle: <CopyIcon className="size-4" />,
      done: <CheckIcon className="size-4 text-success-ink" />,
    },
  },
})

export const Default = meta.story()

export const Swapped = meta.story({ args: { value: "done" } })

function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light")

  return (
    <Button
      variant="secondary"
      aria-label={theme === "light" ? "Use dark theme" : "Use light theme"}
      prefix={<IconSwap value={theme} marks={{ light: <SunIcon />, dark: <MoonIcon /> }} />}
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
    />
  )
}

/** The marks cross-fade as the state changes, both ways. */
export const InButton = meta.story({
  render: () => <ThemeToggle />,
  play: async ({ canvas, userEvent }) => {
    // The mark on show is the one a screen reader is not told to skip.
    const button = canvas.getByRole("button")
    function shown() {
      return button.querySelector('[aria-hidden="false"]')
    }

    const sun = shown()
    await userEvent.click(button)
    const moon = shown()
    await expect(moon).not.toBe(sun)
    await userEvent.click(button)
    await expect(shown()).toBe(sun)
  },
})
