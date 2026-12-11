import type { Decorator } from "@storybook/react-vite"
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { createContext, type ReactNode, use, useState } from "react"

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

/**
 * For a component that needs TanStack Router: a router link, or state kept in the URL's search
 * params. A story sets the starting URL with `parameters: { router: { path: "/sites?page=2" } }`.
 */
export function withRouter(Story: DecoratorArgs[0], { parameters }: DecoratorArgs[1]) {
  const path: string = parameters.router?.path ?? "/"
  return <StoryRouter story={Story} path={path} />
}
