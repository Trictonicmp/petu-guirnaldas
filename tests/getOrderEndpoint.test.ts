import { expect, test } from 'bun:test'
import { createGetOrderHandler } from '../supabase/functions/get-order/handler'

const id = '0123456789abcdef0123456789abcdef'
const app = 'https://app.example.test'
const requestFor = (path: string, init?: RequestInit) =>
  new Request(`https://functions.example.test/get-order${path}`, init)
const createHandler = (fetcher: typeof fetch) => createGetOrderHandler({
  supabaseUrl: 'https://project.example.test',
  anonKey: 'public-key',
  allowedOrigin: app,
  request: fetcher,
})

test('consulta un pedido sin exponer claves privadas y permite el origen configurado', async () => {
  let called = false
  const handler = createHandler(async (input, init) => {
    called = true
    expect(String(input)).toBe('https://project.example.test/rest/v1/rpc/get_order')
    expect(new Headers(init?.headers).get('apikey')).toBe('public-key')
    expect(JSON.parse(String(init?.body))).toEqual({ p_id: id })
    return Response.json([{ templateId: 'prueba' }])
  })
  const response = await handler(requestFor(`?id=${id}`, { headers: { origin: app } }))
  expect(called).toBe(true)
  expect(response.status).toBe(200)
  expect(response.headers.get('access-control-allow-origin')).toBe(app)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toEqual({ items: [{ templateId: 'prueba' }] })
})

test('rechaza identificadores inválidos sin consultar la base y permite ids anteriores', async () => {
  let calls = 0
  const handler = createHandler(async () => { calls++; return Response.json(null) })
  expect((await handler(requestFor('?id=malicioso'))).status).toBe(400)
  expect(calls).toBe(0)
  expect((await handler(requestFor('?id=0123456789abcdef'))).status).toBe(404)
  expect(calls).toBe(1)
})

test('reporta errores de la base sin devolver detalles internos', async () => {
  const handler = createHandler(async () => new Response('detalle interno', { status: 500 }))
  const response = await handler(requestFor(`?id=${id}`))
  expect(response.status).toBe(502)
  expect(await response.text()).not.toContain('detalle interno')
})

test('responde al preflight solo para el origen permitido y rechaza escrituras', async () => {
  const handler = createHandler(async () => { throw new Error('No debe consultar la base.') })
  const allowed = await handler(requestFor('', { method: 'OPTIONS', headers: { origin: app } }))
  expect(allowed.status).toBe(204)
  expect(allowed.headers.get('access-control-allow-origin')).toBe(app)
  const other = await handler(requestFor('', { method: 'OPTIONS', headers: { origin: 'https://otro.test' } }))
  expect(other.headers.get('access-control-allow-origin')).toBeNull()
  expect((await handler(requestFor('', { method: 'POST' }))).status).toBe(405)
})
