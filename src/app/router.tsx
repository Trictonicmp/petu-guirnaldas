import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router'
import GarlandPage from './GarlandPage'

const rootRoute = createRootRoute({ component: Outlet })

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search: Record<string, unknown>): { p?: string } => {
    const order = typeof search.p === 'string' || typeof search.p === 'number' ? String(search.p).trim() : ''
    return {
      p: order || undefined,
    }
  },
  component: GarlandPage,
})

export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute]) })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
