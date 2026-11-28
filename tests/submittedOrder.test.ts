import { expect, test } from 'bun:test'
import { validateSubmittedOrder } from '../src/domain/order/validateOrder'
import type { Template } from '../src/domain/template/types'

const template: Template = {
  id: 'foto', version: 1, viewBox: '0 0 100 100',
  layers: [
    { id: 'color-base', kind: 'color', z: 1, paletteId: 'base' },
    { id: 'photo-foto', kind: 'photo', z: 2, area: { x: 0, y: 0, width: 100, height: 100 } },
  ],
}
const templates = new Map([[template.id, template]])
const palettes = { base: ['rojo'] }
const photoId = 'c0d0e0f0-1111-4111-8111-000000000001'
const photos = new Map([[photoId, 'https://example.test/photos/assigned.jpg']])
const makeOrder = () => Array.from({ length: 10 }, (_, index) => ({
  id: `c0d0e0f0-1111-4111-8111-${String(index).padStart(12, '0')}`,
  templateId: 'foto', version: 1,
  overrides: {
    'color-base': { kind: 'color', optionId: 'rojo' },
    'photo-foto': { kind: 'photo', photoId, transform: { x: 0, y: 0, scale: 1, rotation: 0 } },
  },
}))

test('resuelve una foto de la sesión y valida el pedido contra el catálogo', () => {
  const result = validateSubmittedOrder(makeOrder(), templates, palettes, photos)
  expect(result).toHaveLength(10)
  expect(result[0].overrides['photo-foto']).toEqual({
    kind: 'photo', url: 'https://example.test/photos/assigned.jpg',
    transform: { x: 0, y: 0, scale: 1, rotation: 0 },
  })
})

test('rechaza fotos ajenas, urls enviadas por el cliente y opciones no permitidas', () => {
  expect(() => validateSubmittedOrder(makeOrder(), templates, palettes, new Map())).toThrow()
  const withUrl = makeOrder()
  Object.assign(withUrl[0].overrides['photo-foto'], { url: 'https://attacker.test/foto.jpg' })
  expect(() => validateSubmittedOrder(withUrl, templates, palettes, photos)).toThrow()
  const withInvalidColor = makeOrder()
  withInvalidColor[0].overrides['color-base'].optionId = 'otro'
  expect(() => validateSubmittedOrder(withInvalidColor, templates, palettes, photos)).toThrow()
})

test('rechaza posiciones incompletas, repetidas y versiones desconocidas', () => {
  expect(() => validateSubmittedOrder(makeOrder().slice(1), templates, palettes, photos)).toThrow()
  const duplicated = makeOrder()
  duplicated[1].id = duplicated[0].id
  expect(() => validateSubmittedOrder(duplicated, templates, palettes, photos)).toThrow()
  const changedVersion = makeOrder()
  changedVersion[0].version = 2
  expect(() => validateSubmittedOrder(changedVersion, templates, palettes, photos)).toThrow()
})
