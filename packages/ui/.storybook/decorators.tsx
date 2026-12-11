import type { Decorator } from "@storybook/react-vite"
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { type ComponentProps, createContext, type ReactNode, use, useState } from "react"
import { definePreviewAddon } from "storybook/internal/csf"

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

/**
 * A plain link for a component's `render` slot. A bare `<a />` there fails the lint rule that
 * every link has a label, since its text comes from the component that renders it.
 */
export function StoryLink(props: ComponentProps<"a">) {
  return <a {...props} />
}
