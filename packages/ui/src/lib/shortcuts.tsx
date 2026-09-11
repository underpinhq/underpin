"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import { useHotkeys } from "react-hotkeys-hook"
import { Kbd } from "../components/kbd"
import { cn } from "./variants"

export interface Shortcut {
  /**
   * react-hotkeys-hook key string: `d`, `mod+k`, `shift+?`, `left`. Matched on the character the
   * key produces, so a letter is the key labelled with it on any layout.
   */
  keys: string

  /** Human label shown in the reference dialog, e.g. "Today". */
  label: string

  /** Section in the reference dialog, e.g. "Date range". Sections appear in registration order. */
  group: string

  handler: (event: KeyboardEvent) => void

  /** Default true. A disabled shortcut neither fires nor shows up in the reference dialog. */
  enabled?: boolean

  /** Fire while typing in inputs, textareas, selects and contenteditable. Default false. */
  enableOnFormTags?: boolean
}

export interface ShortcutGroup {
  group: string
  shortcuts: { keys: string; label: string }[]
}

/* Registry ------------------------------------------------------------------------------------ */

type Registration = Pick<Shortcut, "group" | "keys" | "label">

const EMPTY: ShortcutGroup[] = []
const listeners = new Set<() => void>()

let registrations: Registration[] = []
let snapshot = EMPTY

/** Rebuilt once per change, so `useSyncExternalStore` sees a referentially stable snapshot. */
function publish() {
  const groups = new Map<string, ShortcutGroup>()
  const seen = new Set<string>()

  for (const { group, keys, label } of registrations) {
    const id = `${group}\t${keys}\t${label}`
    if (seen.has(id)) continue
    seen.add(id)

    const existing = groups.get(group) ?? { group, shortcuts: [] }
    existing.shortcuts.push({ keys, label })
    groups.set(group, existing)
  }

  snapshot = groups.size ? [...groups.values()] : EMPTY
  for (const listener of listeners) listener()
}

/** Add rows to the registry and get back the call that removes them. `useShortcuts` is the way in. */
export function registerShortcuts(entries: Registration[]) {
  registrations = [...registrations, ...entries]
  publish()

  return () => {
    registrations = registrations.filter(entry => !entries.includes(entry))
    publish()
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => void listeners.delete(onChange)
}

/** The current list outside React, for tests. */
export function getShortcutList() {
  return snapshot
}

/** The shortcuts mounted right now, grouped, for the reference dialog. Empty on the server. */
export function useShortcutList(): ShortcutGroup[] {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => EMPTY,
  )
}

/* Dispatch ------------------------------------------------------------------------------------ */

/**
 * `useKey`: match the character the key produced, not its physical position, so `d` is the key
 * labelled D on an AZERTY keyboard too. Form tags are filtered per shortcut below, and
 * `preventDefault` is ours: the library would run it before knowing whether anything matched.
 */
const HOTKEY_OPTIONS = { useKey: true, enableOnFormTags: true, enableOnContentEditable: true }

const FORM_TAGS = ["INPUT", "TEXTAREA", "SELECT"]

function isFormTarget(target: Element | null) {
  return (
    !!target && (FORM_TAGS.includes(target.tagName) || (target as HTMLElement).isContentEditable)
  )
}

/** The library reports the hotkey it matched lower-cased and trimmed; compare like for like. */
function toHotkey(keys: string) {
  return keys.trim().toLowerCase()
}

/**
 * Register any number of shortcuts for as long as the component is mounted. One `useHotkeys` call
 * carries them all, since the list may change length between renders, and the callback routes
 * back to the right handler by the hotkey string the library matched.
 */
export function useShortcuts(shortcuts: Shortcut[]) {
  const active = shortcuts.filter(shortcut => shortcut.enabled !== false)

  // The latest handlers, read by the dispatch callback without re-registering anything
  const activeRef = useRef(active)
  useEffect(() => {
    activeRef.current = active
  })

  const hotkeys = [...new Set(active.map(shortcut => toHotkey(shortcut.keys)))].join(",")

  useHotkeys(
    hotkeys,
    (event, hotkeysEvent) => {
      if (event.repeat) return

      const target = event.target instanceof Element ? event.target : null

      // ponytail: anything typed inside an open modal belongs to that modal, the shortcuts the
      // modal registered itself included. Move to scopes if one of those ever needs to fire.
      if (target?.closest('[role="dialog"]')) return

      const typing = isFormTarget(target)
      const matched = activeRef.current.filter(
        shortcut =>
          toHotkey(shortcut.keys) === hotkeysEvent.hotkey && (shortcut.enableOnFormTags || !typing),
      )

      if (matched.length === 0) return

      event.preventDefault()
      for (const shortcut of matched) shortcut.handler(event)
    },
    HOTKEY_OPTIONS,
  )

  // Only the metadata reaches the dialog, so re-register when that changes, not on every render
  const signature = active.map(s => `${s.group}\t${s.keys}\t${s.label}`).join("\n")

  useEffect(() => {
    return registerShortcuts(
      activeRef.current.map(({ group, keys, label }) => ({ group, keys, label })),
    )
  }, [signature])
}

/** A single shortcut, for the common case. */
export function useShortcut(shortcut: Shortcut) {
  useShortcuts([shortcut])
}

/* Presentation -------------------------------------------------------------------------------- */

/** In Apple order (control, option, shift, command): [mac glyph, label elsewhere]. */
const MODIFIERS: Record<string, [string, string]> = {
  ctrl: ["⌃", "Ctrl"],
  alt: ["⌥", "Alt"],
  shift: ["⇧", "⇧"],
  mod: ["⌘", "Ctrl"],
}

const KEY_LABELS: Record<string, string> = {
  left: "←",
  right: "→",
  up: "↑",
  down: "↓",
  esc: "Esc",
  escape: "Esc",
  enter: "↵",
  space: "Space",
}

type NavigatorPlatform = Navigator & { userAgentData?: { platform?: string } }

/** Read once; there is no platform on the server, so it renders the spelled-out labels there. */
const isMac =
  typeof navigator !== "undefined" &&
  /mac/i.test((navigator as NavigatorPlatform).userAgentData?.platform || navigator.platform)

/** A key string as badge parts: the modifiers in Apple order, then the key. Platform injectable for tests. */
export function formatKeys(keys: string, mac = isMac): string[] {
  const parts = toHotkey(keys)
    .split("+")
    .map(part => part.trim())
  const key = parts.find(part => !(part in MODIFIERS)) ?? ""
  let modifiers = parts.filter(part => part in MODIFIERS)

  // `shift+?` is typed as one key; the shift is only there so the library can match it
  if (modifiers.length === 1 && modifiers[0] === "shift" && /^[^a-z0-9]$/.test(key)) modifiers = []

  const label =
    KEY_LABELS[key] ?? (key.length <= 1 ? key.toUpperCase() : key[0]!.toUpperCase() + key.slice(1))

  return [
    ...Object.keys(MODIFIERS)
      .filter(modifier => modifiers.includes(modifier))
      .map(modifier => MODIFIERS[modifier]![mac ? 0 : 1]),
    label,
  ]
}

/** The badge for one key string, a box per part, in the font the platform draws modifiers in. */
export function ShortcutKeys({ keys, className }: { keys: string; className?: string }) {
  const parts = formatKeys(keys)
  // Glyphs read as one cluster on `Kbd`'s own hairline gap ("⇧X"); a modifier spelled out in
  // words, which is every modifier off a Mac, runs into its key at that gap and needs air.
  const spelled = parts.some(part => part.length > 1)

  return (
    <Kbd className={cn("shrink-0", spelled && "gap-[0.35em]", className)}>
      {parts.map(part => (
        <span key={part}>{part}</span>
      ))}
    </Kbd>
  )
}
