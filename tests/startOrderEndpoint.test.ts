import { expect, test } from 'bun:test'
import { createStartOrderHandler } from '../supabase/functions/start-order/handler'
import { BodyTooLarge, readBoundedBody } from '../supabase/functions/_shared/boundedBody'

const requestKey = 'c0d0e0f0-1111-4111-8111-000000000001'
const secret = 'a'.repeat(64)
const origin = 'https://app.example.test'
const payload = { requestKey, sessionSecret: secret, captchaToken: 'valid' }
const makeRequest = (value: unknown) => new Request('https://functions.test/start-order', {
  method: 'POST', headers: { 'Content-Type': 'application/json', origin }, body: JSON.stringify(value),
})
const createHandler = (request: typeof fetch) => createStartOrderHandler({
  supabaseUrl: 'https://project.example.test', serviceKey: 'server-secret',
  allowedOrigin: origin, captchaSecret: 'captcha-secret', captchaSiteKey: 'site-key', hourlyLimit: 50, request,
})

test('verifica captcha antes de abrir una sesión y guarda solo el hash de su secreto', async () => {
  let calls = 0
  const handler = createHandler(async (input, init) => {
    calls++
    if (calls === 1) {
      expect(String(input)).toBe('https://api.hcaptcha.com/siteverify')
      return Response.json({ success: true })
    }
    expect(String(input)).toBe('https://project.example.test/rest/v1/rpc/start_order_submission')
    const body = JSON.parse(String(init?.body))
    expect(body.p_request_key).toBe(requestKey)
    expect(body.p_secret_hash).toMatch(/^[a-f0-9]{64}$/)
    expect(body.p_secret_hash).not.toBe(secret)
    expect(body.p_hourly_limit).toBe(50)
    return Response.json({ status: 'active', expiresAt: '2026-11-27T14:00:00Z' })
  })
  const response = await handler(makeRequest(payload))
  expect(response.status).toBe(200)
  expect(response.headers.get('access-control-allow-origin')).toBe(origin)
  expect(await response.json()).toEqual({ status: 'active', expiresAt: '2026-11-27T14:00:00Z' })
  expect(calls).toBe(2)
})

test('rechaza captcha inválido y solicitudes inválidas sin abrir una sesión', async () => {
  let calls = 0
  const handler = createHandler(async () => { calls++; return Response.json({ success: false }) })
  expect((await handler(makeRequest(payload))).status).toBe(403)
  expect(calls).toBe(1)
  expect((await handler(makeRequest({ ...payload, sessionSecret: 'corto' }))).status).toBe(400)
  expect(calls).toBe(1)
})

test('acepta tokens largos y sigue limitando el cuerpo de la solicitud', async () => {
  const overhead = new TextEncoder().encode(JSON.stringify({ ...payload, captchaToken: '' })).length
  for (const size of [3072, 9000, 16 * 1024 - overhead]) {
    const token = 'a'.repeat(size)
    let calls = 0
    const handler = createHandler(async (_input, init) => {
      calls++
      if (calls === 1) {
        if (!(init?.body instanceof URLSearchParams)) throw new Error('Solicitud de hCaptcha inválida.')
        expect(init.body.get('response')).toBe(token)
        return Response.json({ success: true })
      }
      return Response.json({ status: 'active', expiresAt: '2026-11-27T14:00:00Z' })
    })
    expect((await handler(makeRequest({ ...payload, captchaToken: token }))).status).toBe(200)
    expect(calls).toBe(2)
  }
  let called = false
  const handler = createHandler(async () => { called = true; return Response.json({}) })
  expect((await handler(makeRequest({ ...payload, captchaToken: 'a'.repeat(16 * 1024 - overhead + 1) }))).status).toBe(413)
  expect(called).toBe(false)
})

test('propaga el límite global y permite recuperar un pedido confirmado', async () => {
  for (const [result, status] of [
    [{ status: 'rate_limited' }, 429],
    [{ status: 'conflict' }, 409],
    [{ status: 'expired' }, 409],
    [{ status: 'completed', orderId: '0123456789abcdef' }, 200],
  ] as const) {
    let calls = 0
    const handler = createHandler(async () => Response.json(++calls === 1 ? { success: true } : result))
    expect((await handler(makeRequest(payload))).status).toBe(status)
  }
})

test('limita el tamaño real del cuerpo aunque no tenga content-length fiable', async () => {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(4))
      controller.enqueue(new Uint8Array(5))
      controller.close()
    },
  })
  const request = new Request('https://functions.test/', { method: 'POST', body: stream, duplex: 'half' } as RequestInit)
  await expect(readBoundedBody(request, 8)).rejects.toBeInstanceOf(BodyTooLarge)
})
