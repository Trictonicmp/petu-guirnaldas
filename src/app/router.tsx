import { lazy, Suspense } from 'react'
import { Spinner } from '@fluentui/react-components'
import { createRootRoute, createRoute, createRouter, Outlet, redirect } from '@tanstack/react-router'
import CollectionLoading from '../components/CollectionLoading'

const ChristmasPage = lazy(() => import('./GarlandPage'))
const DayOfTheDeadPage = lazy(() => import('../legacy/app/App'))
const OrderPage = lazy(() => import('./OrderPage'))

type CollectionSearch = { p?: string; g?: string }

function validateSearch(search: Record<string, unknown>): CollectionSearch {
  const order = typeof search.p === 'string' || typeof search.p === 'number' ? String(search.p).trim() : ''
  const garland = typeof search.g === 'string' || typeof search.g === 'number' ? String(search.g) : ''
  return {
    p: order || undefined,
    g: garland || undefined,
  }
}

function CollectionUnavailable() {
  return <main className="app-shell"><h1>Colección no disponible</h1><p>La colección solicitada no existe o no está publicada.</p></main>
}

const rootRoute = createRootRoute({ component: Outlet, notFoundComponent: CollectionUnavailable })
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch,
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/$collectionSlug',
      params: { collectionSlug: search.g ? 'dia-de-muertos-2026' : 'navidad-2026' },
      search,
      replace: true,
    })
  },
})

const collectionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$collectionSlug',
  validateSearch,
  component: CollectionPage,
})

const orderRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$collectionSlug/pedido/$orderId',
  component: () => <Suspense fallback={<Spinner label="Cargando pedido..." />}><OrderPage /></Suspense>,
})

function CollectionPage() {
  const { collectionSlug } = collectionRoute.useParams()
  if (collectionSlug !== 'navidad-2026' && collectionSlug !== 'dia-de-muertos-2026') return <CollectionUnavailable />
  return (
    <Suspense fallback={collectionSlug === 'navidad-2026' ? <CollectionLoading /> : <Spinner label="Cargando colección..." />}>
      {collectionSlug === 'navidad-2026' ? <ChristmasPage /> : <DayOfTheDeadPage />}
    </Suspense>
  )
}

export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute, collectionRoute, orderRoute]) })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
