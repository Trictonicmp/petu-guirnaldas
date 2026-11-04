import { expect, test } from 'bun:test'
import { countConfigured, createEmptySlots, isGarlandComplete, withoutPhotos } from '../src/domain/garland/layered'
import { buildLayeredWhatsAppMessage } from '../src/services/garlandMessage'

test('withoutPhotos quita solo las fotos', () => {
  const result = withoutPhotos({
    'color-pino': { kind: 'color', optionId: 'rojo' },
    'photo-foto': { kind: 'photo', url: 'blob:x', transform: { x: 0, y: 0, scale: 1, rotation: 0 } },
  })
  expect(Object.keys(result)).toEqual(['color-pino'])
})

test('la guirnalda se completa con 10 banderines', () => {
  const slots = createEmptySlots().map((_, index) => ({ id: String(index), designId: 'navidad-pino', overrides: {} }))
  expect(isGarlandComplete(slots)).toBe(true)
  expect(countConfigured(createEmptySlots())).toBe(0)
})

test('el mensaje de WhatsApp lista diseño, texto y foto', () => {
  const slots = createEmptySlots()
  slots[0] = { id: 'a', designId: 'navidad-pino', overrides: { 'text-nombre': { kind: 'text', text: ' Sofía ', fontId: 'guirnaldas', colorId: 'blanco' } } }
  slots[2] = { id: 'b', designId: 'navidad-esfera', overrides: { 'photo-foto': { kind: 'photo', url: 'blob:x', transform: { x: 0, y: 0, scale: 1, rotation: 0 } } } }
  expect(buildLayeredWhatsAppMessage('#123', slots)).toBe(
    'Pedido: #123\nHola, diseñé esta guirnalda:\n\n1. Pino, texto: Sofía\n3. Esfera, con foto',
  )
})
