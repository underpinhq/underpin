import { expect, mock, spyOn, test } from "bun:test"
import { click, registerDom, render } from "../../test-dom"

registerDom()

function button(label: string) {
  const match = [...document.querySelectorAll("button")].find(element =>
    element.textContent?.startsWith(label),
  )
  if (!match) throw new Error(`Missing button: ${label}`)
  return match
}

async function setup(browser = false, onError?: (error: unknown) => void) {
  const { act, useState } = await import("react")
  const {
    createRootRoute,
    createRouter,
    createBrowserHistory,
    createMemoryHistory,
    RouterProvider,
  } = await import("@tanstack/react-router")
  const { UnsavedChangesProvider, useGuardedAction, useUnsavedChanges } =
    await import("./unsaved-changes")
  const first = mock(() => {})
  const second = mock(() => {})
  const signOut = mock(async () => {
    await Promise.resolve()
    await router.navigate({ to: "/login" })
  })

  function Details() {
    useUnsavedChanges({ when: true, onDiscard: second })
    return null
  }

  function Editor() {
    const [dirty, setDirty] = useState(true)
    const [details, setDetails] = useState(true)
    const guard = useGuardedAction()
    useUnsavedChanges({ when: dirty, onDiscard: first })
    return (
      <>
        {details && <Details />}
        <button type="button" onClick={() => setDirty(false)}>
          Save
        </button>
        <button type="button" onClick={() => setDetails(false)}>
          Remove
        </button>
        <button type="button" onClick={() => guard(signOut, { onError })}>
          Sign out
        </button>
      </>
    )
  }

  const history = browser ? createBrowserHistory() : createMemoryHistory({ initialEntries: ["/"] })
  const router = createRouter({
    history,
    routeTree: createRootRoute({
      component: () => (
        <UnsavedChangesProvider>
          <Editor />
        </UnsavedChangesProvider>
      ),
    }),
  })
  const view = await render(<RouterProvider router={router} />)
  await act(() => router.load())

  return {
    first,
    second,
    signOut,
    router,
    push: async (path: string) => {
      await act(async () => history.push(path))
    },
    dispose: async () => {
      await view.unmount()
      history.destroy()
    },
  }
}

function unloadBlocked() {
  const event = new Event("beforeunload", { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

test("search and hash changes preserve edits, cancel stays and discard resumes navigation", async () => {
  const { push, router, first, second, dispose } = await setup()
  try {
    await push("/?tab=profile#name")
    expect(router.history.location.href).toBe("/?tab=profile#name")
    await push("/elsewhere")
    await click(button("Keep editing"))
    expect(router.history.location.pathname).toBe("/")
    expect(first).not.toHaveBeenCalled()
    expect(second).not.toHaveBeenCalled()
    await push("/elsewhere")
    await click(button("Discard changes"))
    expect(router.history.location.pathname).toBe("/elsewhere")
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
  } finally {
    await dispose()
  }
})

test("saving one form leaves the other protected until it unmounts", async () => {
  const { signOut, dispose } = await setup(true)
  try {
    await click(button("Save"))
    expect(unloadBlocked()).toBe(true)
    await click(button("Sign out"))
    await click(button("Keep editing"))
    expect(signOut).not.toHaveBeenCalled()
    await click(button("Remove"))
    expect(unloadBlocked()).toBe(false)
    await click(button("Sign out"))
    expect(signOut).toHaveBeenCalledTimes(1)
  } finally {
    await dispose()
  }
})

test("a confirmed async action can redirect without another prompt", async () => {
  const { signOut, router, first, second, dispose } = await setup()
  try {
    await click(button("Remove"))
    await click(button("Sign out"))
    await click(button("Discard changes"))
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(router.history.location.pathname).toBe("/login")
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  } finally {
    await dispose()
  }
})

test("an explicit redirect after saving bypasses the blocker", async () => {
  const { act } = await import("react")
  const { router, first, dispose } = await setup()
  try {
    await act(() => router.navigate({ to: "/saved", ignoreBlocker: true }))
    expect(router.history.location.pathname).toBe("/saved")
    expect(first).not.toHaveBeenCalled()
  } finally {
    await dispose()
  }
})

test("a clean action reports a rejection and can run again", async () => {
  const onError = mock((error: unknown) => error)
  const { signOut, dispose } = await setup(false, onError)
  const failure = new Error("Sign out failed")
  signOut.mockRejectedValueOnce(failure)
  try {
    await click(button("Save"))
    await click(button("Remove"))
    await click(button("Sign out"))
    expect(onError).toHaveBeenCalledWith(failure)
    await click(button("Sign out"))
    expect(signOut).toHaveBeenCalledTimes(2)
    expect(onError).toHaveBeenCalledTimes(1)
  } finally {
    await dispose()
  }
})

test("a rejected confirmation protects edits until a retry succeeds", async () => {
  const onError = mock((error: unknown) => error)
  const { signOut, first, second, dispose } = await setup(true, onError)
  const failure = new Error("Sign out failed")
  signOut.mockRejectedValueOnce(failure)
  try {
    await click(button("Sign out"))
    await click(button("Discard changes"))
    expect(onError).toHaveBeenCalledWith(failure)
    expect(first).not.toHaveBeenCalled()
    expect(second).not.toHaveBeenCalled()
    expect(unloadBlocked()).toBe(true)
    await click(button("Discard changes"))
    expect(signOut).toHaveBeenCalledTimes(2)
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledTimes(1)
  } finally {
    await dispose()
  }
})

test("an action without an error handler logs the failure", async () => {
  const { signOut, dispose } = await setup()
  const failure = new Error("Sign out failed")
  signOut.mockRejectedValueOnce(failure)
  const log = spyOn(console, "error").mockImplementation(() => {})
  try {
    await click(button("Sign out"))
    await click(button("Discard changes"))
    expect(log).toHaveBeenCalledWith(failure)
  } finally {
    log.mockRestore()
    await dispose()
  }
})
