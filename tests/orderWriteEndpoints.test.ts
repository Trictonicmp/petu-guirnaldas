import { expect, test } from 'bun:test'
import { createUploadPhotoHandler } from '../supabase/functions/upload-order-photo/handler'
import { createCompleteOrderHandler } from '../supabase/functions/complete-order/handler'
import { orderCatalog } from '../supabase/functions/_shared/orderCatalog.generated'

const requestKey = 'c0d0e0f0-1111-4111-8111-000000000001'
const photoId = 'c0d0e0f0-1111-4111-8111-000000000002'
const objectName = 'c0d0e0f0-1111-4111-8111-000000000003.png'
const orderId = 'abcdef0123456789abcdef0123456789'
const headers = { 'x-request-key': requestKey, 'x-session-secret': 'a'.repeat(64) }
const deps = (request: typeof fetch) => ({
  supabaseUrl: 'https://project.example.test', serviceKey: 'server-secret',
  allowedOrigin: 'https://app.example.test', request,
})
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const photoRequest = (bytes = png) => new Request('https://functions.test/upload-order-photo', {
  method: 'POST', headers: { ...headers, 'x-photo-id': photoId, 'Content-Type': 'image/png' }, body: bytes,
})

test('autoriza, valida y sube una foto a la ruta asignada por el servidor', async () => {
  const calls: string[] = []
  const handler = createUploadPhotoHandler({ ...deps(async (input, init) => {
    const url = new URL(String(input))
    calls.push(url.pathname)
    if (url.pathname.endsWith('/authorize_order_photo')) return Response.json({ status: 'authorized', objectName })
    if (url.pathname.endsWith('/claim_order_photo')) return Response.json({ status: 'upload' })
    if (url.pathname.includes('/storage/')) {
      expect(url.pathname).toBe(`/storage/v1/object/order-photos/${objectName}`)
      expect(new Headers(init?.headers).get('x-upsert')).toBe('true')
      return Response.json({})
    }
    if (url.pathname.endsWith('/finish_order_photo')) return Response.json({ status: 'ready' })
    throw new Error('RPC inesperada')
  }), attemptLimit: 50 })
  expect((await handler(photoRequest())).status).toBe(200)
  expect(calls.map((path) => path.split('/').pop())).toEqual([
    'authorize_order_photo', 'claim_order_photo', objectName, 'finish_order_photo',
  ])
})

test('un reintento de foto confirmada no vuelve a subir y una sesión inválida no lee la foto', async () => {
  const calls: string[] = []
  const ready = createUploadPhotoHandler({ ...deps(async (input) => {
    const path = new URL(String(input)).pathname
    calls.push(path)
    return Response.json(path.endsWith('/authorize_order_photo') ? { status: 'authorized', objectName } : { status: 'ready' })
  }), attemptLimit: 50 })
  expect((await ready(photoRequest())).status).toBe(200)
  expect(calls).toHaveLength(2)
  const denied = createUploadPhotoHandler({ ...deps(async () => Response.json({ status: 'unauthorized' })), attemptLimit: 50 })
  expect((await denied(photoRequest())).status).toBe(401)
})

test('rechaza contenido diferente, imágenes no admitidas y exceso de cuota', async () => {
  let state = 'conflict'
  const handler = createUploadPhotoHandler({ ...deps(async (input) =>
    Response.json(String(input).endsWith('/authorize_order_photo') ? { status: 'authorized', objectName } : { status: state }),
  ), attemptLimit: 50 })
  expect((await handler(photoRequest())).status).toBe(409)
  expect((await handler(photoRequest(new Uint8Array([1, 2, 3])))).status).toBe(400)
  state = 'rate_limited'
  expect((await handler(photoRequest())).status).toBe(429)
})

const photoTemplate = orderCatalog.templates.find((template) => template.layers.some((layer) => layer.kind === 'photo'))!
const photoLayer = photoTemplate.layers.find((layer) => layer.kind === 'photo')!
const makeItems = () => Array.from({ length: 10 }, (_, index) => ({
  id: `c0d0e0f0-1111-4111-8111-${String(index).padStart(12, '0')}`,
  templateId: photoTemplate.id, version: photoTemplate.version,
  overrides: { [photoLayer.id]: { kind: 'photo', photoId, transform: { x: 0, y: 0, scale: 1, rotation: 0 } } },
}))
const completeRequest = (items: unknown) => new Request('https://functions.test/complete-order', {
  method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
  body: JSON.stringify({ collectionSlug: 'navidad-2026', purchaseNumber: ' 123 ', items }),
})

test('confirma diez posiciones y resuelve las fotos de la sesión a URLs del bucket', async () => {
  let finished = 0
  const handler = createCompleteOrderHandler(deps(async (input, init) => {
    if (String(input).endsWith('/get_order_submission')) return Response.json({ status: 'active', photos: { [photoId]: objectName } })
    expect(String(input)).toEndWith('/finish_order_submission')
    const body = JSON.parse(String(init?.body))
    expect(body.p_purchase_number).toBe('123')
    expect(body.p_items[0].overrides[photoLayer.id]).toEqual({
      kind: 'photo', url: `https://project.example.test/storage/v1/object/public/order-photos/${objectName}`,
      transform: { x: 0, y: 0, scale: 1, rotation: 0 },
    })
    finished++
    return Response.json({ status: 'completed', orderId })
  }))
  const response = await handler(completeRequest(makeItems()))
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ orderId })
  expect(finished).toBe(1)
})

test('no confirma fotos ajenas, diseños inválidos ni sesiones vencidas', async () => {
  let finishCalls = 0
  let session: unknown = { status: 'active', photos: {} }
  const handler = createCompleteOrderHandler(deps(async (input) => {
    if (String(input).endsWith('/get_order_submission')) return Response.json(session)
    finishCalls++
    return Response.json({ status: 'completed', orderId })
  }))
  expect((await handler(completeRequest(makeItems()))).status).toBe(400)
  const changed = makeItems()
  changed[0].version += 1
  session = { status: 'active', photos: { [photoId]: objectName } }
  expect((await handler(completeRequest(changed))).status).toBe(400)
  session = { status: 'unauthorized' }
  expect((await handler(completeRequest(makeItems()))).status).toBe(401)
  expect(finishCalls).toBe(0)
})
