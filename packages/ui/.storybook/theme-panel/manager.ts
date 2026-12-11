// No JSX here: Storybook builds the manager with the classic transform and never links its
// `React.createElement` to the React it shares with addons, so the panel calls `createElement`.
import { createElement, useState } from "react"
import { Button } from "storybook/internal/components"
import { addons, types, useChannel, useGlobals } from "storybook/manager-api"
import {
  ADDON_ID,
  DEFAULTS_EVENT,
  GLOBAL_KEY,
  PANEL_ID,
  type ThemeDefaults,
  type ThemeSettings,
} from "./shared"

// Plain elements, so the panel takes the manager's own font and text colour in either theme.
const FORM_STYLE = {
  display: "flex",
  flexDirection: "column",
  gap: 16,
  padding: 16,
  maxWidth: 420,
} as const

const ROW_STYLE = {
  display: "grid",
  gridTemplateColumns: "7rem 1fr 4.5rem",
  alignItems: "center",
  gap: 12,
} as const

const VALUE_STYLE = { fontFamily: "monospace", textAlign: "right" } as const

const NOTE_STYLE = { margin: 0, opacity: 0.7, lineHeight: 1.5 } as const

interface ThemeControlsProps {
  defaults: ThemeDefaults
  settings: ThemeSettings
  onChange: (settings: ThemeSettings | undefined) => void
}

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}

function Slider({ label, value, min, max, step, onChange }: SliderProps) {
  return createElement(
    "label",
    { style: ROW_STYLE },
    label,
    createElement("input", {
      type: "range",
      min,
      max,
      step,
      value,
      onChange: (event: { target: HTMLInputElement }) => onChange(event.target.valueAsNumber),
    }),
    createElement("output", { style: VALUE_STYLE }, value),
  )
}

function ThemeControls({ defaults, settings, onChange }: ThemeControlsProps) {
  const values = { ...defaults, ...settings }

  return createElement(
    "div",
    { style: FORM_STYLE },
    createElement(Slider, {
      label: "Gray hue",
      value: values.grayHue,
      min: 0,
      max: 360,
      step: 1,
      onChange: grayHue => onChange({ ...settings, grayHue }),
    }),
    createElement(Slider, {
      label: "Gray chroma",
      value: values.grayChroma,
      min: 0,
      max: 4,
      step: 0.05,
      onChange: grayChroma => onChange({ ...settings, grayChroma }),
    }),
    createElement(
      "label",
      { style: ROW_STYLE },
      "Brand",
      createElement("input", {
        type: "color",
        value: values.brand,
        onChange: (event: { target: HTMLInputElement }) =>
          onChange({ ...settings, brand: event.target.value }),
      }),
      createElement("output", { style: VALUE_STYLE }, values.brand),
    ),
    createElement(
      "div",
      null,
      createElement(
        Button,
        {
          variant: "outline",
          size: "small",
          ariaLabel: false,
          disabled: Object.keys(settings).length === 0,
          onClick: () => onChange(undefined),
        },
        "Reset to the defaults",
      ),
    ),
    createElement(
      "p",
      { style: NOTE_STYLE },
      "Sets ",
      createElement("code", null, "--gray-hue"),
      ", ",
      createElement("code", null, "--gray-chroma"),
      " and the ",
      createElement("code", null, "--color-brand"),
      " tokens on the page, as a product's stylesheet does. The brand colour is the light solid: its ink, tint and dark theme follow from it.",
    ),
  )
}

function ThemePanel({ active }: { active: boolean }) {
  const [globals, updateGlobals] = useGlobals()
  const [defaults, setDefaults] = useState<ThemeDefaults | undefined>(
    () => addons.getChannel().last(DEFAULTS_EVENT)?.[0],
  )
  useChannel({ [DEFAULTS_EVENT]: setDefaults })

  const settings: ThemeSettings = globals[GLOBAL_KEY] ?? {}

  if (!active) return null
  return defaults
    ? createElement(ThemeControls, {
        defaults,
        settings,
        onChange: next => updateGlobals({ [GLOBAL_KEY]: next }),
      })
    : createElement(
        "div",
        { style: FORM_STYLE },
        createElement("p", { style: NOTE_STYLE }, "Open a story to load the theme."),
      )
}

/** Registers the Theme panel beside Controls. */
export function registerThemePanel() {
  addons.register(ADDON_ID, () => {
    addons.add(PANEL_ID, {
      type: types.PANEL,
      title: "Theme",
      render: ({ active }) => createElement(ThemePanel, { active: Boolean(active) }),
    })
  })
}
