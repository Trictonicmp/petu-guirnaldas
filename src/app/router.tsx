import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router'
import App from './App'
import ChristmasSphereEditor from './ChristmasSphereEditor'

const rootRoute = createRootRoute({ component: Outlet })

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search: Record<string, unknown>): { g?: string; p?: string } => {
    const order = typeof search.p === 'string' || typeof search.p === 'number' ? String(search.p).trim() : ''
    return {
      g: typeof search.g === 'string' && search.g ? search.g : undefined,
      p: order || undefined,
    }
  },
  component: App,
})

const christmasSphereRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/navidad-2026',
  component: ChristmasSphereEditor,
})

export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute, christmasSphereRoute]) })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
