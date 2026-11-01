import { createRootRoute, createRoute, createRouter, Outlet, notFound, redirect } from '@tanstack/react-router'
import { getCollectionBySlug, getCurrentCollection } from '../domain/collection/catalog'
import App from './App'
import NotFound from './NotFound'

type GarlandSearch = { g?: string; p?: string }

// El router convierte valores numéricos (p=123) a number, por eso se normaliza a string.
const validateSearch = (search: Record<string, unknown>): GarlandSearch => {
  const order = typeof search.p === 'string' || typeof search.p === 'number' ? String(search.p).trim() : ''
  return {
    g: typeof search.g === 'string' && search.g ? search.g : undefined,
    p: order || undefined,
  }
}

const rootRoute = createRootRoute({ component: Outlet, notFoundComponent: NotFound })

// "/" redirige a la colección vigente conservando ?g= y ?p= (links viejos).
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch,
  beforeLoad: ({ search }) => {
    const current = getCurrentCollection()
    if (!current) throw notFound()
    throw redirect({ to: '/$collectionSlug', params: { collectionSlug: current.slug }, search, replace: true })
  },
})

const collectionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$collectionSlug',
  validateSearch,
  beforeLoad: ({ params }) => {
    if (!getCollectionBySlug(params.collectionSlug)) throw notFound()
  },
  component: App,
  notFoundComponent: NotFound,
})

// Query plana (sin JSON): mantiene ?p=123 y ?g=... tal como se comparten.
const parseSearch = (search: string) => Object.fromEntries(new URLSearchParams(search))
const stringifySearch = (search: Record<string, unknown>) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) if (value !== undefined && value !== null) params.set(key, String(value))
  const query = params.toString()
  return query ? `?${query}` : ''
}

export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute, collectionRoute]), parseSearch, stringifySearch })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
