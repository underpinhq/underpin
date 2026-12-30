"use client"

import { useSyncExternalStore } from "react"
import { ComputerIcon, MoonIcon, SunIcon } from "../../lib/icons"
import {
  SegmentedControl,
  SegmentedControlItem,
  type SegmentedControlProps,
} from "../primitives/segmented-control"

export type Theme = "system" | "light" | "dark"

const STORAGE_KEY = "theme"
const OS_DARK_QUERY = "(prefers-color-scheme: dark)"
const THEMES: readonly Theme[] = ["system", "light", "dark"]

const listeners = new Set<() => void>()
let current: Theme | undefined
// Remove the listener from the same list that registered it.
let osScheme: MediaQueryList | undefined

function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && THEMES.includes(value as Theme)
}

function readStored(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return isTheme(stored) ? stored : "system"
  } catch {
    return "system"
  }
}

function writeStored(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Theme changes still apply in memory when the browser blocks storage.
  }
}

function applyTheme(theme: Theme) {
  const root = document.documentElement

  if (theme === "system") delete root.dataset.theme
  else root.dataset.theme = theme
}

// Change colours in one frame without interrupting motion such as the theme selector.
function suspendColorTransitions() {
  const style = document.createElement("style")
  style.textContent =
    "*,*::before,*::after{transition-property:translate,transform,width,height,inset!important}"
  document.head.append(style)

  // A media query event can run before the next style pass, so wait two frames.
  requestAnimationFrame(() => requestAnimationFrame(() => style.remove()))
}

function emit() {
  for (const listener of listeners) listener()
}

function onStorage(event: StorageEvent) {
  // Clearing storage in another tab sends a null key.
  if (event.key !== null && event.key !== STORAGE_KEY) return

  current = readStored()
  suspendColorTransitions()
  applyTheme(current)
  emit()
}

function onSchemeChange() {
  if (current === "system") suspendColorTransitions()
}

function getSnapshot(): Theme {
  current ??= readStored()
  return current
}

function getServerSnapshot(): Theme {
  return "system"
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener("storage", onStorage)
    osScheme = window.matchMedia(OS_DARK_QUERY)
    osScheme.addEventListener("change", onSchemeChange)
    applyTheme(getSnapshot())
  }

  listeners.add(listener)

  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return

    window.removeEventListener("storage", onStorage)
    osScheme?.removeEventListener("change", onSchemeChange)
  }
}

function setTheme(theme: Theme) {
  if (theme === current) return

  current = theme
  writeStored(theme)
  suspendColorTransitions()
  applyTheme(theme)
  emit()
}

/**
 * Reads and updates the theme across tabs. The server renders `system`, so apply
 * `localStorage.theme` to `data-theme` before the first paint to avoid a flash.
 */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  return [theme, setTheme]
}

const THEME_OPTIONS = [
  { value: "system", label: "System", icon: ComputerIcon },
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
] as const

interface ThemeSelectProps extends Omit<
  SegmentedControlProps<Theme>,
  "value" | "defaultValue" | "onValueChange" | "variant" | "size"
> {
  /** Shows icons only for narrow spaces. */
  compact?: boolean
}

/** Lets users choose light, dark or their system theme. */
export function ThemeSelect({ compact, ...props }: ThemeSelectProps) {
  const [theme, setTheme] = useTheme()

  return (
    <SegmentedControl
      value={theme}
      size={compact ? "xs" : "md"}
      aria-label="Theme"
      onValueChange={setTheme}
      {...props}
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
        <SegmentedControlItem key={value} value={value} aria-label={compact ? label : undefined}>
          {compact ? <Icon /> : label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}
