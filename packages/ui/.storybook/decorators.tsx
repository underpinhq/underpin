import { DocsContainer } from "@storybook/addon-docs/blocks"
import type { Decorator } from "@storybook/react-vite"
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { type ComponentProps, createContext, type ReactNode, use, useState } from "react"
import { definePreviewAddon } from "storybook/internal/csf"
import { waitForAnimations } from "storybook/preview-api"
import { TooltipProvider } from "../src/components/tooltip"

type DecoratorArgs = Parameters<Decorator>
type RenderStory = () => ReactNode

/** Renders the story, read on every render so a changed arg reaches the route. */
const StoryContext = createContext<RenderStory>(() => null)

function StoryRoute() {
  return use(StoryContext)()
}

/**
 * Renders the story at every path of a TanStack Router held in memory, starting at `path`. A
 * link the story follows changes the router's location, not the Storybook frame's.
 */
function createStoryRouter(path: string) {
  return createRouter({
    routeTree: createRootRoute({ component: StoryRoute, notFoundComponent: StoryRoute }),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
}

function StoryRouter({ story, path }: { story: RenderStory; path: string }) {
  const [router] = useState(() => createStoryRouter(path))

  return (
    <StoryContext value={story}>
      <RouterProvider router={router} />
    </StoryContext>
  )
}

interface RouterParameters {
  router?: {
    /** The URL the router starts at, with its search params: "/sites?page=2". */
    path?: string
  }
}

/** Resolves on the next frame. */
function nextFrame() {
  return new Promise(resolve => requestAnimationFrame(resolve))
}

/**
 * Waits, after a story's `play`, for every popup it closed to leave the page. Base UI marks a
 * part that is still fading out with `data-ending-style` and removes it only once its exit
 * animation ends, a few frames after the close. The accessibility check would otherwise read it
 * half gone: a list that has lost the field that names it, a dialog mid-exit. The preview lists
 * this before the accessibility addon, so it runs first. A popup still leaving after a second
 * is left to the check.
 */
export function settleAnimations() {
  return definePreviewAddon({
    async afterEach() {
      await waitForAnimations()
      const deadline = performance.now() + 1000
      while (document.querySelector("[data-ending-style]") && performance.now() < deadline) {
        await nextFrame()
      }
      await nextFrame()
    },
  })
}

/** Types the `router` parameter on every story. The preview lists it with its addons. */
export function routerParameters() {
  return definePreviewAddon<{ parameters: RouterParameters }>({})
}

/**
 * For a component that needs TanStack Router: a router link, or state kept in the URL's search
 * params. A story sets the starting URL with `parameters: { router: { path: "/sites?page=2" } }`.
 */
export function withRouter(Story: DecoratorArgs[0], { parameters }: DecoratorArgs[1]) {
  const { router }: RouterParameters = parameters
  return <StoryRouter story={Story} path={router?.path ?? "/"} />
}

/** Highseat's root provider: a short wait, and a second in which the next tooltip opens at once. */
const TOOLTIP_PROVIDER_PROPS = {
  delay: 250,
  closeDelay: 0,
  timeout: 1000,
} satisfies ComponentProps<typeof TooltipProvider>

/**
 * The one tooltip provider a product mounts at its root, which holds the popup every `Tooltip`
 * and disabled reason opens. A docs page renders many stories in one document and its container
 * holds the provider there, since the popup's handle takes a single root per document.
 */
export function withTooltips(Story: DecoratorArgs[0], { viewMode }: DecoratorArgs[1]) {
  if (viewMode === "docs") return <Story />

  return (
    <TooltipProvider {...TOOLTIP_PROVIDER_PROPS}>
      <Story />
    </TooltipProvider>
  )
}

/** The docs page's container, holding the docs page's one tooltip provider. */
export function TooltipDocsContainer({ children, ...props }: ComponentProps<typeof DocsContainer>) {
  return (
    <DocsContainer {...props}>
      <TooltipProvider {...TOOLTIP_PROVIDER_PROPS}>{children}</TooltipProvider>
    </DocsContainer>
  )
}

/**
 * The value a story holds for a controlled field: it follows each change the field reports, and
 * starts again from the `value` arg whenever the Controls panel changes it. Storybook's
 * `useArgs` writes back to the args, but its update never re-renders the story under the
 * story tests, so a field driven by it ignores typing there.
 */
export function useStoryValue<Value>(value: Value) {
  const [current, setCurrent] = useState(value)
  const [seen, setSeen] = useState(value)

  if (value !== seen) {
    setSeen(value)
    setCurrent(value)
  }

  return [current, setCurrent] as const
}
