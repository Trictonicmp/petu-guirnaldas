import { expect, test } from 'bun:test'
import { createCleanupHandler } from '../supabase/functions/cleanup-order-photos/handler'

const requestKey = 'c0d0e0f0-1111-4111-8111-000000000001'
const lease = 'c0d0e0f0-1111-4111-8111-000000000002'
const objectName = 'c0d0e0f0-1111-4111-8111-000000000003.png'
const secret = 'a'.repeat(64)
const makeRequest = (value: string) => new Request('https://functions.test/cleanup', {
  method: 'POST', headers: { 'x-cleanup-secret': value },
})
const createHandler = (request: typeof fetch) => createCleanupHandler({
  supabaseUrl: 'https://project.example.test', serviceKey: 'server-secret', cleanupSecret: secret, request,
})

test('exige el secreto del trabajo antes de acceder a la base', async () => {
  let called = false
  const handler = createHandler(async () => { called = true; return Response.json({}) })
  expect((await handler(makeRequest('incorrecto'))).status).toBe(401)
  expect(called).toBe(false)
})

test('elimina por Storage API y confirma la limpieza solo después del éxito', async () => {
  const calls: string[] = []
  let claimed = false
  const handler = createHandler(async (input, init) => {
    const url = new URL(String(input))
    calls.push(url.pathname)
    if (url.pathname.endsWith('/claim_order_photo_cleanup')) {
      if (claimed) return Response.json({ status: 'empty' })
      claimed = true
      return Response.json({ status: 'claimed', requestKey, lease, paths: [objectName] })
    }
    if (url.pathname === '/storage/v1/object/order-photos') {
      expect(init?.method).toBe('DELETE')
      expect(JSON.parse(String(init?.body))).toEqual({ prefixes: [objectName] })
      return Response.json([])
    }
    if (url.pathname.endsWith('/finish_order_photo_cleanup')) {
      expect(JSON.parse(String(init?.body))).toEqual({ p_request_key: requestKey, p_lease: lease })
      return Response.json({ status: 'finished' })
    }
    throw new Error('RPC inesperada')
  })
  const result = await handler(makeRequest(secret))
  expect(result.status).toBe(200)
  expect(await result.json()).toEqual({ cleaned: 1 })
  expect(calls.map((path) => path.split('/').pop())).toEqual([
    'claim_order_photo_cleanup', 'order-photos', 'finish_order_photo_cleanup', 'claim_order_photo_cleanup',
  ])
})

test('no confirma la limpieza cuando falla Storage, permitiendo un reintento', async () => {
  let finishCalls = 0
  const handler = createHandler(async (input) => {
    const path = new URL(String(input)).pathname
    if (path.endsWith('/claim_order_photo_cleanup')) return Response.json({ status: 'claimed', requestKey, lease, paths: [objectName] })
    if (path.includes('/storage/')) return new Response(null, { status: 500 })
    finishCalls++
    return Response.json({ status: 'finished' })
  })
  expect((await handler(makeRequest(secret))).status).toBe(502)
  expect(finishCalls).toBe(0)
})
