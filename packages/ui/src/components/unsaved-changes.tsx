"use client"

import { useBlocker } from "@tanstack/react-router"
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { ConfirmDialog } from "./confirm-dialog"

export interface UnsavedChangesOptions {
  when: boolean
  /** Reset edits if the form stays mounted after confirmation. */
  onDiscard?: () => void
}

export interface GuardedActionLabels {
  description?: ReactNode
  action?: ReactNode
}

interface PendingAction extends GuardedActionLabels {
  run: () => void | Promise<unknown>
}

interface Guard {
  register: (discard: () => void) => () => void
  request: (run: PendingAction["run"], labels?: GuardedActionLabels) => void
}

const GuardContext = createContext<Guard | null>(null)

function useGuard() {
  const guard = use(GuardContext)
  if (!guard) throw new Error("Wrap the form and its actions in UnsavedChangesProvider.")
  return guard
}

/**
 * Place inside TanStack Router, above the forms and actions that share a confirmation dialog.
 * Search and hash changes keep the current page. After a successful save, navigate with
 * `ignoreBlocker: true` only if no other form needs protection.
 */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const [forms] = useState(() => new Set<() => void>())
  const [dirty, setDirty] = useState(false)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const running = useRef(false)

  const register = useCallback(
    (discard: () => void) => {
      forms.add(discard)
      setDirty(true)
      return () => {
        forms.delete(discard)
        setDirty(forms.size > 0)
      }
    },
    [forms],
  )

  function hasChanges() {
    return forms.size > 0 && !running.current
  }

  const blocker = useBlocker({
    disabled: !dirty,
    shouldBlockFn: ({ current, next }) => current.pathname !== next.pathname && hasChanges(),
    enableBeforeUnload: hasChanges,
    withResolver: true,
  })

  const guard: Guard = {
    register,
    request(run, labels) {
      if (pending || running.current || blocker.status === "blocked") return
      if (!forms.size) {
        void run()
        return
      }
      setPending({ run, ...labels })
    },
  }

  function cancel() {
    setPending(null)
    blocker.reset?.()
  }

  async function confirm() {
    if (running.current) return
    running.current = true
    try {
      for (const discard of forms) discard()
      if (pending) {
        blocker.reset?.()
        await pending.run()
        setPending(null)
      } else {
        blocker.proceed?.()
      }
    } finally {
      running.current = false
    }
  }

  return (
    <GuardContext value={guard}>
      {children}
      <ConfirmDialog
        open={!!pending || blocker.status === "blocked"}
        title="Discard unsaved changes?"
        description={pending?.description ?? "You’ll lose your unsaved edits."}
        action={pending?.action ?? "Discard changes"}
        cancelLabel="Keep editing"
        onOpenChange={open => {
          if (!open) cancel()
        }}
        onConfirm={confirm}
      />
    </GuardContext>
  )
}

/** Register one form. Each form decides which edits count as unsaved. */
export function useUnsavedChanges({ when, onDiscard }: UnsavedChangesOptions) {
  const { register } = useGuard()
  const discard = useRef(onDiscard)
  useLayoutEffect(() => {
    discard.current = onDiscard
  }, [onDiscard])
  useLayoutEffect(() => {
    if (when) return register(() => discard.current?.())
  }, [register, when])
}

/** Run a callback immediately when clean, or after confirmation. Return async work to guard its redirect. */
export function useGuardedAction() {
  return useGuard().request
}
