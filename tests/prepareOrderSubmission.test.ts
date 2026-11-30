import { expect, test } from 'bun:test'
import type { LayeredSlot } from '../src/domain/garland/layered'
import type { Template } from '../src/domain/template/types'
import { prepareOrderSubmission } from '../src/services/prepareOrderSubmission'

const photoId = 'c0d0e0f0-1111-4111-8111-000000000001'
const template: Template = {
  id: 'foto', version: 1, viewBox: '0 0 100 100',
  layers: [{ id: 'photo-foto', kind: 'photo', z: 1, area: { x: 0, y: 0, width: 100, height: 100 } }],
}
const templates = new Map([[template.id, template]])
const makeSlots = (): LayeredSlot[] => Array.from({ length: 10 }, (_, index) => ({
  id: `c0d0e0f0-1111-4111-8111-${String(index).padStart(12, '0')}`,
  designId: template.id,
  overrides: { 'photo-foto': {
    kind: 'photo', photoId, url: 'data:image/png;base64,preview',
    transform: { x: 0, y: 0, scale: 1, rotation: 0 },
  } },
}))

test('prepara referencias de foto y carga el original compartido una sola vez', async () => {
  const original = new Blob(['original'], { type: 'image/png' })
  const calls: string[] = []
  const result = await prepareOrderSubmission(makeSlots(), templates, {}, async (id) => {
    calls.push(id)
    return { original, previewUrl: 'data:image/png;base64,preview' }
  })
  expect(calls).toEqual([photoId])
  expect(result.photos.get(photoId)).toBe(original)
  expect(result.items[0].overrides['photo-foto']).toEqual({
    kind: 'photo', photoId, transform: { x: 0, y: 0, scale: 1, rotation: 0 },
  })
})

test('rechaza originales ausentes, vacíos o demasiado grandes sin modificar el borrador', async () => {
  const slots = makeSlots()
  const before = structuredClone(slots)
  await expect(prepareOrderSubmission(slots, templates, {}, async () => undefined)).rejects.toThrow()
  await expect(prepareOrderSubmission(slots, templates, {}, async () => ({
    original: new Blob([], { type: 'image/png' }), previewUrl: '',
  }))).rejects.toThrow()
  await expect(prepareOrderSubmission(slots, templates, {}, async () => ({
    original: new Blob([new Uint8Array(15 * 1024 * 1024 + 1)], { type: 'image/png' }), previewUrl: '',
  }))).rejects.toThrow()
  expect(slots).toEqual(before)
})

test('indica las posiciones que comparten una foto ausente o inválida', async () => {
  const slots = makeSlots()
  await expect(prepareOrderSubmission(slots, templates, {}, async () => undefined))
    .rejects.toThrow('banderines indicados (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)')
  await expect(prepareOrderSubmission(slots, templates, {}, async () => ({
    original: new Blob(['x'], { type: 'image/gif' }), previewUrl: '',
  }))).rejects.toThrow('debe ser JPG, PNG o WebP')
})

test('rechaza configuraciones no válidas antes de acceder a los originales', async () => {
  const slots = makeSlots()
  slots[0] = null
  let called = false
  await expect(prepareOrderSubmission(slots, templates, {}, async () => {
    called = true
    return undefined
  })).rejects.toThrow()
  expect(called).toBe(false)
})
