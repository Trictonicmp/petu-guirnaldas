import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createPhotoRemindersHandler } from '../supabase/functions/photo-reminders/handler'

const requestKey = 'c0d0e0f0-1111-4111-8111-000000000001'
const lease = 'c0d0e0f0-1111-4111-8111-000000000002'
const secret = 'a'.repeat(64)
const order = { requestKey, purchaseNumber: '123', createdAt: '2026-11-01T10:00:00Z' }
const makeRequest = (payload: unknown, value = secret) => new Request('https://functions.test/reminders', {
  method: 'POST', headers: { 'x-reminder-secret': value }, body: JSON.stringify(payload),
})
const createHandler = (request: typeof fetch) => createPhotoRemindersHandler({
  supabaseUrl: 'https://project.example.test', serviceKey: 'server-secret', reminderSecret: secret, request,
})

test('exige el secreto antes de consultar pedidos y rechaza acciones inválidas', async () => {
  let called = false
  const handler = createHandler(async () => { called = true; return Response.json({}) })
  expect((await handler(makeRequest({ action: 'claim' }, 'incorrecto'))).status).toBe(401)
  expect((await handler(makeRequest({ action: 'finish', lease: 'inválido' }))).status).toBe(400)
  expect(called).toBe(false)
})

test('solo devuelve datos necesarios y confirma el lote reclamado', async () => {
  const handler = createHandler(async (input, init) => {
    if (String(input).endsWith('/claim_order_photo_reminders')) {
      return Response.json({ status: 'claimed', lease, orders: [{ ...order, photoUrl: 'private' }] })
    }
    expect(JSON.parse(String(init?.body))).toEqual({ p_lease: lease })
    return Response.json({ status: 'finished', count: 1 })
  })
  expect(await (await handler(makeRequest({ action: 'claim' }))).json()).toEqual({ status: 'claimed', lease, orders: [order] })
  expect(await (await handler(makeRequest({ action: 'finish', lease }))).json()).toEqual({ status: 'finished', count: 1 })
})

test('no entrega un lote inválido ni confirma un lote perdido', async () => {
  const handler = createHandler(async (input) => String(input).endsWith('/claim_order_photo_reminders')
    ? Response.json({ status: 'claimed', lease, orders: [{ ...order, requestKey: 'mal' }] })
    : Response.json({ status: 'conflict' }))
  expect((await handler(makeRequest({ action: 'claim' }))).status).toBe(502)
  expect((await handler(makeRequest({ action: 'finish', lease }))).status).toBe(409)
})

function runScript(options: { sendFails?: boolean; empty?: boolean } = {}) {
  const actions: string[] = []
  let email: { body: string } | undefined
  let released = false
  const properties: Record<string, string> = {
    PHOTO_REMINDER_URL: 'https://project.example.test/functions/v1/photo-reminders',
    PHOTO_REMINDER_SECRET: secret,
    PHOTO_REMINDER_EMAIL: 'owner@example.test',
  }
  const context = {
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => { released = true } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (name: string) => properties[name] }) },
    UrlFetchApp: { fetch: (_url: string, init: { payload: string }) => {
      const payload = JSON.parse(init.payload)
      actions.push(payload.action)
      const result = payload.action === 'claim'
        ? options.empty ? { status: 'empty' } : { status: 'claimed', lease, orders: [order] }
        : { status: 'finished', count: 1 }
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify(result) }
    } },
    MailApp: { sendEmail: (message: { body: string }) => {
      if (options.sendFails) throw new Error('No se pudo enviar')
      email = message
    } },
  }
  const script = readFileSync(new URL('../scripts/photo-reminders.gs', import.meta.url), 'utf8')
  let error: unknown
  try { runInNewContext(`${script}\nsendPhotoReminders()`, context) } catch (caught) { error = caught }
  return { actions, email, released, error }
}

test('envía un correo con referencias y confirma solo después del envío', () => {
  const result = runScript()
  expect(result.error).toBeUndefined()
  expect(result.actions).toEqual(['claim', 'finish'])
  expect(result.email?.body).toContain(requestKey)
  expect(result.email?.body).not.toContain('https://')
  expect(result.released).toBe(true)
})

test('no confirma si falla el correo y no envía si no hay pendientes', () => {
  const failed = runScript({ sendFails: true })
  expect(failed.error).toBeDefined()
  expect(failed.actions).toEqual(['claim'])
  expect(failed.released).toBe(true)
  const empty = runScript({ empty: true })
  expect(empty.actions).toEqual(['claim'])
  expect(empty.email).toBeUndefined()
})
