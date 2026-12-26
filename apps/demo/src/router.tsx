import { LANGS } from '@osm-editor-kit/tree-taxonomy-data'
import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { z } from 'zod'
import { Layout } from './Layout.tsx'
import { ListPage } from './ListPage.tsx'
import { routerSearch } from './routerSearch.ts'
import { TaggingPage } from './TaggingPage.tsx'
import { TreePage } from './TreePage.tsx'

const rootRoute = createRootRoute({
  // of both pages: the tags are still there after a look at the list
  validateSearch: z.object({ tags: z.record(z.string(), z.string()).optional().catch(undefined) }),
  component: Layout,
})
const taggingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: TaggingPage,
})
const listRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/list',
  validateSearch: z.object({
    q: z.coerce.string().optional().catch(undefined),
    lang: z.enum(LANGS).optional().catch(undefined),
  }),
  component: ListPage,
})
const treeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/family-tree',
  // the open branch; without it the one of the tags
  validateSearch: z.object({ at: z.string().optional().catch(undefined) }),
  component: TreePage,
})

export const router = createRouter({
  routeTree: rootRoute.addChildren([taggingRoute, treeRoute, listRoute]),
  basepath: import.meta.env.BASE_URL,
  trailingSlash: 'never',
  parseSearch: routerSearch.parse,
  stringifySearch: routerSearch.stringify,
  defaultNotFoundComponent: () => <p>There is no such page.</p>,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
