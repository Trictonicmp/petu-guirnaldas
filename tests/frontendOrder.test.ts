import { expect, test } from 'bun:test'
import type { Template } from '../src/domain/template/types'
import { recoverOrder } from '../src/services/recoverOrder'
import { fetchOrder, submitOrder, type OrderSubmissionProgress } from '../src/services/submitOrder'
import type { OrderSubmission } from '../src/services/prepareOrderSubmission'

const orderId = 'abcdef0123456789abcdef0123456789'
const photoId = 'c0d0e0f0-1111-4111-8111-000000000002'
const settings = { supabaseUrl: 'https://project.example.test', anonKey: 'public-key' }
const photoUrl = `${settings.supabaseUrl}/storage/v1/object/public/order-photos/c0d0e0f0-1111-4111-8111-000000000003.png`
const template: Template = {
  id: 'foto', version: 1, viewBox: '0 0 100 100',
  layers: [{ id: 'photo-foto', kind: 'photo', z: 1, area: { x: 0, y: 0, width: 100, height: 100 } }],
}
const makeItems = () => Array.from({ length: 10 }, (_, index) => ({
  id: `c0d0e0f0-1111-4111-8111-${String(index).padStart(12, '0')}`,
  templateId: template.id, version: 1,
  overrides: { 'photo-foto': { kind: 'photo' as const, photoId, transform: { x: 0, y: 0, scale: 1, rotation: 0 } } },
}))
const submission: OrderSubmission = {
  items: makeItems(), photos: new Map([[photoId, new Blob(['foto'], { type: 'image/png' })]]),
}
const storage = () => {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
}

test('recupera un envío tras perder la respuesta de confirmación sin subir de nuevo', async () => {
  const saved = storage()
  const sessions: Record<string, unknown>[] = []
  let completed = false
  let uploads = 0
  const request: typeof fetch = async (input, init) => {
    const endpoint = new URL(String(input)).pathname.split('/').pop()
    if (endpoint === 'start-order') {
      sessions.push(JSON.parse(String(init?.body)))
      return Response.json(completed ? { status: 'completed', orderId } : { status: 'active' })
    }
    if (endpoint === 'upload-order-photo') {
      uploads++
      expect(new Headers(init?.headers).get('x-photo-id')).toBe(photoId)
      return Response.json({ status: 'ready' })
    }
    if (endpoint === 'complete-order') {
      completed = true
      throw new Error('Se perdió la respuesta.')
    }
    throw new Error('Solicitud inesperada')
  }
  const deps = { settings, storage: saved, request }
  await expect(submitOrder(submission, '123', 'token-1', deps)).rejects.toThrow('Se perdió la respuesta.')
  expect(await submitOrder(submission, '123', 'token-2', deps)).toBe(orderId)
  expect(uploads).toBe(1)
  expect(sessions[0].requestKey).toBe(sessions[1].requestKey)
  expect(sessions[0].sessionSecret).toBe(sessions[1].sessionSecret)
  expect(sessions[0].captchaToken).not.toBe(sessions[1].captchaToken)
})

test('un pedido modificado obtiene otra sesión y una sesión expirada puede reiniciarse', async () => {
  const saved = storage()
  const keys: string[] = []
  let expire = false
  const request: typeof fetch = async (input, init) => {
    if (String(input).endsWith('/start-order')) {
      keys.push(JSON.parse(String(init?.body)).requestKey)
      return expire
        ? Response.json({ error: 'El envío expiró. Inicia uno nuevo.' }, { status: 409 })
        : Response.json({ status: 'completed', orderId })
    }
    throw new Error('Solicitud inesperada')
  }
  const deps = { settings, storage: saved, request }
  await submitOrder(submission, '123', 'token', deps)
  await submitOrder(submission, '456', 'token', deps)
  expect(keys[0]).not.toBe(keys[1])
  expire = true
  await expect(submitOrder(submission, '123', 'token', deps)).rejects.toThrow('expiró')
  expire = false
  await submitOrder(submission, '123', 'token', deps)
  expect(keys[2]).toBe(keys[0])
  expect(keys[3]).not.toBe(keys[0])
})

test('un fallo de almacenamiento no inicia un envío sin clave persistida', async () => {
  let called = false
  const failing = { ...storage(), setItem: () => { throw new Error('Almacenamiento bloqueado') } }
  await expect(submitOrder(submission, '123', 'token', {
    settings, storage: failing, request: async () => { called = true; return Response.json({}) },
  })).rejects.toThrow('Almacenamiento bloqueado')
  expect(called).toBe(false)
})

test('llama fetch sin asociarle las dependencias como contexto', async () => {
  const request: typeof fetch = async function (this: unknown) {
    if (this !== undefined) throw new Error('Contexto de fetch inválido')
    return Response.json({ status: 'completed', orderId })
  }
  expect(await submitOrder(submission, '123', 'token', { settings, storage: storage(), request })).toBe(orderId)
})

test('informa las etapas reales de carga y confirmación de las fotos', async () => {
  const progress: OrderSubmissionProgress[] = []
  const twoPhotos = { ...submission, photos: new Map([
    [photoId, new Blob(['a'], { type: 'image/png' })],
    ['c0d0e0f0-1111-4111-8111-000000000004', new Blob(['b'], { type: 'image/png' })],
  ]) }
  const request: typeof fetch = async (input) => {
    const endpoint = new URL(String(input)).pathname.split('/').pop()
    if (endpoint === 'start-order') return Response.json({ status: 'active' })
    if (endpoint === 'upload-order-photo') return Response.json({ status: 'ready' })
    if (endpoint === 'complete-order') return Response.json({ orderId })
    throw new Error('Solicitud inesperada')
  }
  await submitOrder(twoPhotos, '123', 'token', { settings, storage: storage(), request }, (stage) => progress.push(stage))
  expect(progress).toEqual([
    { stage: 'starting' },
    { stage: 'uploading', current: 1, total: 2 },
    { stage: 'uploading', current: 2, total: 2 },
    { stage: 'confirming' },
  ])
})

test('un envío ya confirmado no anuncia nuevas cargas ni confirmación', async () => {
  const progress: OrderSubmissionProgress[] = []
  await submitOrder(submission, '123', 'token', {
    settings, storage: storage(), request: async () => Response.json({ status: 'completed', orderId }),
  }, (stage) => progress.push(stage))
  expect(progress).toEqual([{ stage: 'starting' }])
})

const savedItems = () => makeItems().map((item) => ({
  ...item, overrides: { 'photo-foto': {
    kind: 'photo', url: photoUrl, transform: { x: 0, y: 0, scale: 1, rotation: 0 },
  } },
}))

test('recupera una foto compartida sin modificar el pedido y avisa si expiró', async () => {
  const items = savedItems()
  const templates = new Map([[template.id, template]])
  let calls = 0
  const result = await recoverOrder(items, templates, {}, settings.supabaseUrl, async () => {
    calls++
    return 'data:image/png;base64,preview'
  })
  expect(calls).toBe(1)
  expect(result.photoUrls).toEqual(Array(10).fill(photoUrl))
  expect(result.slots[0]?.overrides['photo-foto']).toMatchObject({ url: 'data:image/png;base64,preview' })
  expect(result.originalSlots[0]?.overrides['photo-foto']).toMatchObject({ url: photoUrl })
  expect(items[0].overrides['photo-foto'].url).toBe(photoUrl)
  const expired = await recoverOrder(items, templates, {}, settings.supabaseUrl, async () => undefined)
  expect(expired.missingPhotos).toBe(true)
  expect(expired.slots[0]?.overrides['photo-foto']).toBeUndefined()
})

test('rechaza referencias externas, versiones desconocidas y errores de carga', async () => {
  const templates = new Map([[template.id, template]])
  const external = savedItems()
  external[0].overrides['photo-foto'].url = 'https://other.example.test/foto.png'
  await expect(recoverOrder(external, templates, {}, settings.supabaseUrl)).rejects.toThrow()
  const unknownVersion = savedItems()
  unknownVersion[0].version = 2
  await expect(recoverOrder(unknownVersion, templates, {}, settings.supabaseUrl)).rejects.toThrow()
  await expect(recoverOrder(savedItems(), templates, {}, settings.supabaseUrl, async () => {
    throw new Error('Red no disponible')
  })).rejects.toThrow('Red no disponible')
  await expect(fetchOrder('invalid', settings, async () => Response.json({}))).rejects.toThrow('no es válido')
})
