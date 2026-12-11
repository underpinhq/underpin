// The manager compiles JSX to `React.createElement`, so React is in scope by name, as
// Storybook's addon docs write it.
import React, { useState } from "react"
import { AddonPanel, Button } from "storybook/internal/components"
import { addons, types, useChannel, useGlobals } from "storybook/manager-api"
import {
  ADDON_ID,
  DEFAULTS_EVENT,
  GLOBAL_KEY,
  PANEL_ID,
  type ThemeDefaults,
  type ThemeSettings,
} from "./shared"

/**
 * The chroma slider's upper end, as a multiple of the stylesheet's own ramp: 4 tints the
 * canvas visibly and keeps the ink a neutral, which is as far as a product's gray goes.
 */
const MAX_GRAY_CHROMA = 4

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

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}

function Slider({ label, value, min, max, step, onChange }: SliderProps) {
  return (
    <label style={ROW_STYLE}>
      {label}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={event => onChange(event.target.valueAsNumber)}
      />
      <output style={VALUE_STYLE}>{value}</output>
    </label>
  )
}

interface ThemeControlsProps {
  defaults: ThemeDefaults
  settings: ThemeSettings
  onChange: (settings: ThemeSettings | undefined) => void
}

function ThemeControls({ defaults, settings, onChange }: ThemeControlsProps) {
  const values = { ...defaults, ...settings }

  return (
    <div style={FORM_STYLE}>
      <Slider
        label="Gray hue"
        value={values.grayHue}
        min={0}
        max={360}
        step={1}
        onChange={grayHue => onChange({ ...settings, grayHue })}
      />
      <Slider
        label="Gray chroma"
        value={values.grayChroma}
        min={0}
        max={MAX_GRAY_CHROMA}
        step={0.05}
        onChange={grayChroma => onChange({ ...settings, grayChroma })}
      />
      <label style={ROW_STYLE}>
        Brand
        <input
          type="color"
          value={values.brand}
          onChange={event => onChange({ ...settings, brand: event.target.value })}
        />
        <output style={VALUE_STYLE}>{values.brand}</output>
      </label>
      <div>
        <Button
          variant="outline"
          size="small"
          ariaLabel={false}
          disabled={Object.keys(settings).length === 0}
          onClick={() => onChange(undefined)}
        >
          Reset to the defaults
        </Button>
      </div>
      <p style={NOTE_STYLE}>
        Sets <code>--gray-hue</code>, <code>--gray-chroma</code> and the <code>--color-brand</code>{" "}
        tokens on the page, as a product's stylesheet does. The brand colour is the light solid: its
        ink, tint and dark theme follow from it, darkened or lightened where they would not read on
        the canvas. The swatches on the foundations pages follow the panel, and the values printed
        beside them stay the defaults.
      </p>
    </div>
  )
}

function ThemePanel({ active }: { active: boolean }) {
  const [globals, updateGlobals] = useGlobals()
  const [defaults, setDefaults] = useState<ThemeDefaults | undefined>(
    () => addons.getChannel().last(DEFAULTS_EVENT)?.[0],
  )
  useChannel({ [DEFAULTS_EVENT]: setDefaults })

  const settings: ThemeSettings = globals[GLOBAL_KEY] ?? {}

  return (
    <AddonPanel active={active}>
      {defaults ? (
        <ThemeControls
          defaults={defaults}
          settings={settings}
          onChange={next => updateGlobals({ [GLOBAL_KEY]: next })}
        />
      ) : (
        <div style={FORM_STYLE}>
          <p style={NOTE_STYLE}>Open a story to load the theme.</p>
        </div>
      )}
    </AddonPanel>
  )
}

/** Registers the Theme panel beside Controls. */
export function registerThemePanel() {
  addons.register(ADDON_ID, () => {
    addons.add(PANEL_ID, {
      type: types.PANEL,
      title: "Theme",
      render: ({ active }) => <ThemePanel active={Boolean(active)} />,
    })
  })
}
