"use client"

import { useRef, useState } from "react"
import { eyebrowClasses } from "../../lib/classes"
import { matchesMedia, POINTER_FINE } from "../../lib/media"
import { formatKeys, useShortcutList } from "../../lib/shortcuts"
import { cn } from "../../lib/variants"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "../primitives/dialog"
import { EmptyState } from "../primitives/empty-state"
import { SearchInput } from "../primitives/search-input"
import { ShortcutKeys } from "../primitives/shortcut-keys"

interface ShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Lists active shortcuts and lets people search by action, group or key. */
export function ShortcutsDialog({ open, onOpenChange }: ShortcutsDialogProps) {
  const groups = useShortcutList()
  const [search, setSearch] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)

  const query = search.trim().toLowerCase()

  const matches = groups
    .map(group => ({
      group: group.group,
      shortcuts: group.shortcuts.filter(shortcut => {
        const haystack = [shortcut.label, group.group, ...formatKeys(shortcut.keys)]
        return haystack.join(" ").toLowerCase().includes(query)
      }),
    }))
    .filter(group => group.shortcuts.length > 0)

  function handleOpenChange(next: boolean) {
    if (!next) setSearch("")
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="2xl"
        instant
        // Avoid opening the on-screen keyboard over the list.
        initialFocus={() => (matchesMedia(POINTER_FINE) ? searchRef.current : true)}
      >
        {/* A fixed height would push extra columns off screen. Let the dialog scroll. */}
        <DialogHeader
          bordered
          className="sticky top-0 z-20 bg-surface"
          title="Keyboard shortcuts"
        />

        <div className="border-b bg-surface px-6 py-3">
          <SearchInput
            ref={searchRef}
            value={search}
            onValueChange={setSearch}
            placeholder="Search shortcuts"
            aria-label="Search shortcuts"
          />
        </div>

        <div className="gap-x-10 px-6 py-5 sm:columns-2">
          {matches.length === 0 ? (
            <EmptyState variant="inline" title="No shortcuts match" />
          ) : (
            matches.map(group => (
              <div key={group.group} className="mb-5 break-inside-avoid last:mb-0">
                <p className={cn(eyebrowClasses, "mb-1")}>{group.group}</p>

                {group.shortcuts.map(shortcut => (
                  <div
                    key={`${shortcut.keys} ${shortcut.label}`}
                    className="flex items-start justify-between gap-4 py-1.5 text-sm sm:gap-6"
                  >
                    <span className="min-w-0 wrap-anywhere text-ink-secondary">
                      {shortcut.label}
                    </span>

                    <ShortcutKeys keys={shortcut.keys} className="my-0" />
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        <DialogFooter className="sticky bottom-0 z-20 max-sm:hidden">
          <DialogClose variant="primary">Done</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
