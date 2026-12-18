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
import { TooltipProvider } from "../src/components/primitives/tooltip"

type DecoratorArgs = Parameters<Decorator>
type RenderStory = () => ReactNode

export function withStoryWidth(width: string): Decorator {
  return Story => (
    <div className={`max-w-story ${width}`}>
      <Story />
    </div>
  )
}

// Read the current args inside the route on every render.
const StoryContext = createContext<RenderStory>(() => null)

function StoryRoute() {
  return use(StoryContext)()
}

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
    path?: string
  }
}

function nextFrame() {
  return new Promise(resolve => requestAnimationFrame(resolve))
}

// Run before accessibility checks so Base UI can unmount closing popups and their labels.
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

export function routerParameters() {
  return definePreviewAddon<{ parameters: RouterParameters }>({})
}

/** Set router.path to start at a specific URL, including search params. */
export function withRouter(Story: DecoratorArgs[0], { parameters }: DecoratorArgs[1]) {
  const { router }: RouterParameters = parameters
  return <StoryRouter story={Story} path={router?.path ?? "/"} />
}

const TOOLTIP_PROVIDER_PROPS = {
  delay: 250,
  closeDelay: 0,
  timeout: 1000,
} satisfies ComponentProps<typeof TooltipProvider>

// Docs mount one provider per page because the popup handle needs a single root.
export function withTooltips(Story: DecoratorArgs[0], { viewMode }: DecoratorArgs[1]) {
  if (viewMode === "docs") return <Story />

  return (
    <TooltipProvider {...TOOLTIP_PROVIDER_PROPS}>
      <Story />
    </TooltipProvider>
  )
}

export function TooltipDocsContainer({ children, ...props }: ComponentProps<typeof DocsContainer>) {
  return (
    <DocsContainer {...props}>
      <TooltipProvider {...TOOLTIP_PROVIDER_PROPS}>{children}</TooltipProvider>
    </DocsContainer>
  )
}

// Under the test runner useArgs does not rerender on input. Reset local state when Controls change.
export function useStoryValue<Value>(value: Value) {
  const [current, setCurrent] = useState(value)
  const [seen, setSeen] = useState(value)

  if (value !== seen) {
    setSeen(value)
    setCurrent(value)
  }

  return [current, setCurrent] as const
}
