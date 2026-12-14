"use client"

import { ucFirst, uniq } from "@underpin/utils"
import { type KeyboardEventHandler, useEffect, useRef, useSyncExternalStore } from "react"
import { useHotkeys } from "react-hotkeys-hook"

export interface Shortcut {
  /** Matches the typed character across layouts. Use `mod+k` for the platform shortcut. */
  keys: string

  /** Label in the shortcuts dialog. */
  label: string

  /** Dialog groups appear in registration order. */
  group: string

  handler: (event: KeyboardEvent) => void

  /** Defaults to `true`. Disabled shortcuts also disappear from the dialog. */
  enabled?: boolean

  /** Allow shortcuts in form fields and editable content. Defaults to `false`. */
  enableOnFormTags?: boolean

  /** Pass an element inside the dialog to keep its shortcut active while the dialog has focus. */
  container?: Element | null
}

export interface ShortcutGroup {
  group: string
  shortcuts: { keys: string; label: string }[]
}

export interface MenuKeyEvent {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
}

type Registration = Pick<Shortcut, "group" | "keys" | "label">

const EMPTY: ShortcutGroup[] = []
const listeners = new Set<() => void>()

let registrations: Registration[] = []
let snapshot = EMPTY

// Keep the snapshot stable between registry changes for `useSyncExternalStore`.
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

/** Registers shortcut labels and returns a cleanup function. */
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

export function getShortcutList() {
  return snapshot
}

/** Returns mounted shortcuts grouped for the dialog. Empty on the server. */
export function useShortcutList(): ShortcutGroup[] {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => EMPTY,
  )
}

// Capture before Base UI stops printable keys for typeahead. Prevent defaults only after finding a
// match.
const HOTKEY_OPTIONS = {
  useKey: true,
  enableOnFormTags: true,
  enableOnContentEditable: true,
  eventListenerOptions: { capture: true },
}

const KEY_OWNER_SELECTOR = '[role="dialog"],[role="menu"],[role="menubar"],[role="listbox"]'

const NAVIGATOR_SELECTOR = '[role="tablist"],[role="grid"],[role="radiogroup"]'
const NAVIGATION_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]

const DIALOG_SELECTOR = '[role="dialog"]'

const MENU_ROW_SELECTOR = '[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]'

const FORM_TAGS = ["INPUT", "TEXTAREA", "SELECT"]

function isFormTarget(target: Element | null) {
  return (
    !!target && (FORM_TAGS.includes(target.tagName) || (target as HTMLElement).isContentEditable)
  )
}

/** Normalises a shortcut for comparison with the `data-shortcut` on a badge. */
export function toHotkey(keys: string) {
  return keys.trim().toLowerCase()
}

function findMenuBadge(menu: Element, key: string) {
  const hotkey = toHotkey(key)
  return [...menu.querySelectorAll<HTMLElement>("[data-shortcut]")].find(
    badge => badge.dataset.shortcut === hotkey,
  )
}

// Badges outside menu rows describe page shortcuts. Badges inside rows select the row.
function isMenuHint(owner: Element, target: Element, key: string) {
  if (!owner.matches('[role="menu"]') || isFormTarget(target)) return false
  const badge = findMenuBadge(owner, key)
  return !!badge && !badge.closest(MENU_ROW_SELECTOR)
}

/**
 * Dialogs, menus and listboxes reserve keystrokes except page hints in menus. Tabs, grids and
 * radio groups reserve only navigation keys.
 */
export function isWidgetKey(target: Element | null, key: string) {
  if (!target) return false
  const owner = target.closest(KEY_OWNER_SELECTOR)
  if (owner) return !isMenuHint(owner, target, key)
  return NAVIGATION_KEYS.includes(key) && !!target.closest(NAVIGATOR_SELECTOR)
}

function findOwningDialog(target: Element | null, key: string) {
  if (NAVIGATION_KEYS.includes(key) && target?.closest(NAVIGATOR_SELECTOR)) return
  const owner = target?.closest(KEY_OWNER_SELECTOR)
  return owner?.matches(DIALOG_SELECTOR) ? owner : undefined
}

function isEmptyField(target: Element) {
  return (
    (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
    target.value === ""
  )
}

/**
 * Matches a single character to a menu row before typeahead. Allows Shift and an empty search
 * field, so typing a query takes priority after the first character.
 */
export function findShortcutRow(menu: Element, event: MenuKeyEvent) {
  const { key, ctrlKey, metaKey, altKey, target } = event
  if (ctrlKey || metaKey || altKey || key.length !== 1 || key === " ") return
  if (target instanceof Element && isFormTarget(target) && !isEmptyField(target)) return
  return findMenuBadge(menu, key)?.closest<HTMLElement>(MENU_ROW_SELECTOR) ?? undefined
}

/** Registers enabled shortcuts and their labels while the component is mounted. */
export function useShortcuts(shortcuts: Shortcut[]) {
  const active = shortcuts.filter(shortcut => shortcut.enabled !== false)

  // Keep handlers current without registering the keys again.
  const activeRef = useRef(active)
  useEffect(() => {
    activeRef.current = active
  })

  const hotkeys = uniq(active.map(shortcut => toHotkey(shortcut.keys))).join(",")

  useHotkeys(
    hotkeys,
    (event, hotkeysEvent) => {
      if (event.repeat) return

      const target = event.target instanceof Element ? event.target : null
      const widgetKey = isWidgetKey(target, event.key)
      const dialog = widgetKey ? findOwningDialog(target, event.key) : undefined
      if (widgetKey && !dialog) return

      const typing = isFormTarget(target)
      const matched = activeRef.current.filter(
        shortcut =>
          (!dialog || (!!shortcut.container && dialog.contains(shortcut.container))) &&
          toHotkey(shortcut.keys) === hotkeysEvent.hotkey &&
          (shortcut.enableOnFormTags === true || !typing),
      )

      if (matched.length === 0) return

      // Stop the popup’s typeahead from handling the same key.
      event.preventDefault()
      event.stopPropagation()
      for (const shortcut of matched) shortcut.handler(event)
    },
    HOTKEY_OPTIONS,
  )

  // Only changes visible in the dialog should update the registry.
  const signature = active
    .map(shortcut => `${shortcut.group}\t${shortcut.keys}\t${shortcut.label}`)
    .join("\n")

  useEffect(() => {
    return registerShortcuts(
      activeRef.current.map(({ group, keys, label }) => ({ group, keys, label })),
    )
  }, [signature])
}

export function useShortcut(shortcut: Shortcut) {
  useShortcuts([shortcut])
}

// Keep modifiers in Apple order. Each pair holds the Mac label first.
const MODIFIERS: Record<string, [string, string]> = {
  ctrl: ["⌃", "Ctrl"],
  alt: ["⌥", "Alt"],
  shift: ["⇧", "⇧"],
  mod: ["⌘", "Ctrl"],
  meta: ["⌘", "Win"],
}

const SPOKEN_MODIFIERS: Record<string, [string, string]> = {
  ctrl: ["Control", "Control"],
  alt: ["Option", "Alt"],
  shift: ["Shift", "Shift"],
  mod: ["Command", "Control"],
  meta: ["Command", "Windows"],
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

const ARIA_MODIFIERS: Record<string, [string, string]> = {
  ctrl: ["Control", "Control"],
  alt: ["Alt", "Alt"],
  shift: ["Shift", "Shift"],
  mod: ["Meta", "Control"],
  meta: ["Meta", "Meta"],
}

const ARIA_KEYS: Record<string, string> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  up: "ArrowUp",
  down: "ArrowDown",
  esc: "Escape",
  escape: "Escape",
  enter: "Enter",
  space: "Space",
}

const SPOKEN_KEYS: Record<string, string> = {
  left: "Left arrow",
  right: "Right arrow",
  up: "Up arrow",
  down: "Down arrow",
  esc: "Escape",
  escape: "Escape",
  enter: "Enter",
}

/** Matches the `mod` detection in react-hotkeys-hook so the badge agrees with the active key. */
export function isMacUserAgent(userAgent: string): boolean {
  return /mac/i.test(userAgent) && !/iphone|ipad|ipod/i.test(userAgent)
}

function readIsMac() {
  return typeof navigator !== "undefined" && isMacUserAgent(navigator.userAgent)
}

/** Handles Command+Enter on Mac or Ctrl+Enter elsewhere within a form or popup. */
export function onModEnter(callback: () => void): KeyboardEventHandler {
  return event => {
    if (event.key !== "Enter" || event.defaultPrevented) return
    if (event.repeat || event.nativeEvent.isComposing) return

    const modOnly = readIsMac() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
    if (!modOnly || event.shiftKey || event.altKey) return

    event.preventDefault()
    event.stopPropagation()
    callback()
  }
}

function noSubscribe() {
  return () => {}
}

/** Returns `false` through hydration so shortcut labels match the server render. */
export function useIsMac() {
  return useSyncExternalStore(noSubscribe, readIsMac, () => false)
}

interface ParsedKeys {
  modifiers: string[]
  key: string
}

function parseKeys(keys: string): ParsedKeys {
  const parts = toHotkey(keys)
    .split("+")
    .map(part => part.trim())
  const key = parts.find(part => !(part in MODIFIERS)) ?? ""
  const written = parts.filter(part => part in MODIFIERS)

  // Shift is already visible in a symbol such as `?`.
  const shiftedSymbol = written.length === 1 && written[0] === "shift" && /^[^a-z0-9]$/.test(key)
  const modifiers = shiftedSymbol
    ? []
    : Object.keys(MODIFIERS).filter(modifier => written.includes(modifier))

  return { modifiers, key }
}

/** Returns the badge labels in display order, with modifiers first. */
export function formatKeys(keys: string, mac = readIsMac()): string[] {
  const { modifiers, key } = parseKeys(keys)

  return [
    ...modifiers.map(modifier => MODIFIERS[modifier]?.[mac ? 0 : 1] ?? modifier),
    KEY_LABELS[key] ?? ucFirst(key),
  ]
}

/** Returns spoken key names such as “Command K” for screen readers. */
export function formatSpokenKeys(keys: string, mac = readIsMac()) {
  const { modifiers, key } = parseKeys(keys)

  return [
    ...modifiers.map(modifier => SPOKEN_MODIFIERS[modifier]?.[mac ? 0 : 1] ?? modifier),
    SPOKEN_KEYS[key] ?? ucFirst(key),
  ].join(" ")
}

/** Formats `aria-keyshortcuts`, for example `Meta+K`, separately from the control’s name. */
export function formatAriaKeys(keys: string, mac = readIsMac()) {
  const { modifiers, key } = parseKeys(keys)

  return [
    ...modifiers.map(modifier => ARIA_MODIFIERS[modifier]?.[mac ? 0 : 1] ?? modifier),
    ARIA_KEYS[key] ?? ucFirst(key),
  ].join("+")
}
