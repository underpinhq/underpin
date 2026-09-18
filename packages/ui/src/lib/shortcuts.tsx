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

// The registry the reference dialog is built from: every mounted shortcut's metadata, in
// registration order, behind a `useSyncExternalStore` snapshot.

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

// Matching a keystroke to a handler.

/**
 * `useKey`: match the character the key produced, not its physical position, so `d` is the key
 * labelled D on an AZERTY keyboard too. Form tags are filtered per shortcut below, and
 * `preventDefault` is ours: the library would run it before knowing whether anything matched.
 *
 * `capture`: an open Base UI popup (a menu, a select) calls `stopPropagation` on every printable
 * key to feed its own typeahead, so a listener on the document would never see the keys a
 * dropdown covers. Capturing runs the page's shortcuts first, and a match stops the key there.
 */
const HOTKEY_OPTIONS = {
  useKey: true,
  enableOnFormTags: true,
  enableOnContentEditable: true,
  eventListenerOptions: { capture: true },
}

/** An open modal, and every ARIA composite widget that drives itself with the arrow keys. */
const COMPOSITE_SELECTOR =
  '[role="dialog"],[role="tablist"],[role="menu"],[role="menubar"],[role="listbox"],[role="grid"],[role="radiogroup"]'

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

  // The latest handlers, read by the dispatch callback without re-registering anything.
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

      // Two places a key belongs to what it was typed over rather than to the registry.
      // Anything typed inside an open modal belongs to that modal, the shortcuts the modal
      // registered itself included; that is the ceiling on one flat registry, and per-modal
      // scopes (react-hotkeys-hook's HotkeysProvider) are what lifts it. And a composite
      // widget (tabs, a menu, a listbox, a grid, a radio group) owns its own arrow keys, so
      // stepping through the tabs of a card header must not also step the date range.
      if (target?.closest(COMPOSITE_SELECTOR)) return

      const typing = isFormTarget(target)
      const matched = activeRef.current.filter(
        shortcut =>
          toHotkey(shortcut.keys) === hotkeysEvent.hotkey && (shortcut.enableOnFormTags || !typing),
      )

      if (matched.length === 0) return

      // The key belongs to the shortcut, not to whatever it was typed over: an open dropdown
      // should not also run its typeahead on it.
      event.preventDefault()
      event.stopPropagation()
      for (const shortcut of matched) shortcut.handler(event)
    },
    HOTKEY_OPTIONS,
  )

  // Only the metadata reaches the dialog, so re-register when that changes, not on every
  // render.
  const signature = active
    .map(shortcut => `${shortcut.group}\t${shortcut.keys}\t${shortcut.label}`)
    .join("\n")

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

// Spelling a key string out as badge parts.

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

/**
 * Deliberately the same rule react-hotkeys-hook applies internally to decide whether `mod`
 * means Meta or Control. It does not export it, and it only ever runs on a keystroke, so it
 * cannot be reused — but it is the authority on what `mod` actually matches. Detecting the
 * platform some other way (navigator.platform, userAgentData) risks a badge that says ⌘ while
 * the matcher is waiting for Ctrl, and the label would be lying about the shortcut.
 */
export function isMacUserAgent(userAgent: string): boolean {
  return /mac/i.test(userAgent) && !/iphone|ipad|ipod/i.test(userAgent)
}

/** Read at call time, not at import: on the server there is no navigator at all. */
function readIsMac() {
  return typeof navigator !== "undefined" && isMacUserAgent(navigator.userAgent)
}

// The platform never changes within a document, so the store never notifies.
function noSubscribe() {
  return () => {}
}

/**
 * Whether to spell shortcuts the Apple way. A hook rather than a module constant because this
 * package renders under SSR: read at import time, the server produced "Ctrl" and the client
 * hydrated "⌘", which is a hydration mismatch on every shortcut badge. Returning false as the
 * server snapshot makes the first client render agree, then React re-renders with the truth.
 */
export function useIsMac() {
  return useSyncExternalStore(noSubscribe, readIsMac, () => false)
}

/** A key string as badge parts: the modifiers in Apple order, then the key. Platform injectable for tests. */
export function formatKeys(keys: string, mac = readIsMac()): string[] {
  const parts = toHotkey(keys)
    .split("+")
    .map(part => part.trim())
  const key = parts.find(part => !(part in MODIFIERS)) ?? ""
  let modifiers = parts.filter(part => part in MODIFIERS)

  // `shift+?` is typed as one key; the shift is only there so the library can match it.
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
  const parts = formatKeys(keys, useIsMac())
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
