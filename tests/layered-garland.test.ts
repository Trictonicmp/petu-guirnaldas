import { expect, test } from 'bun:test'
import { countConfigured, createEmptySlots, isGarlandComplete, withoutPhotos } from '../src/domain/garland/layered'
import { buildLayeredWhatsAppMessage } from '../src/services/garlandMessage'
import { migrateLayeredGarlandState } from '../src/store/layeredGarlandStore'

test('withoutPhotos quita solo las fotos', () => {
  const result = withoutPhotos({
    'color-pino': { kind: 'color', optionId: 'rojo' },
    'photo-foto': { kind: 'photo', url: 'blob:x', transform: { x: 0, y: 0, scale: 1, rotation: 0 } },
  })
  expect(Object.keys(result)).toEqual(['color-pino'])
})

test('migra las fuentes retiradas a la fuente predeterminada de cada tipo de texto', () => {
  const state = {
    slots: [
      { id: 'nombre', designId: 'huellita-nombre', overrides: { 'text-nombre': { kind: 'text', text: 'Luna', fontId: 'guirnaldas', colorId: 'dorado' } } },
      { id: 'frase', designId: 'liston-frase', overrides: { 'text-frase': { kind: 'text', text: 'Hola', fontId: 'badger', colorId: 'negro' } } },
      null, null, null, null, null, null, null, null,
    ],
    orderNumber: '#123',
  }
  const migrated = migrateLayeredGarlandState(state, 1)
  expect(migrated.slots[0]?.overrides['text-nombre']).toMatchObject({ fontId: 'thick' })
  expect(migrated.slots[1]?.overrides['text-frase']).toMatchObject({ fontId: 'jolly-scriptble' })
})

test('la guirnalda se completa con 10 banderines', () => {
  const slots = createEmptySlots().map((_, index) => ({ id: String(index), designId: 'navidad-marco-huesito-foto', overrides: {} }))
  expect(isGarlandComplete(slots)).toBe(true)
  expect(countConfigured(createEmptySlots())).toBe(0)
})

test('el mensaje de WhatsApp lista diseño, texto y foto', () => {
  const slots = createEmptySlots()
  slots[0] = { id: 'a', designId: 'navidad-marco-huesito-foto', overrides: { 'text-nombre': { kind: 'text', text: ' Sofía ', fontId: 'thick', colorId: 'blanco' } } }
  slots[2] = { id: 'b', designId: 'navidad-esfera', overrides: { 'photo-foto': { kind: 'photo', url: 'blob:x', transform: { x: 0, y: 0, scale: 1, rotation: 0 } } } }
  expect(buildLayeredWhatsAppMessage('#123', slots)).toBe(
    'Pedido: #123\nHola, diseñé esta guirnalda:\n\n1. Marco huesito foto, texto: Sofía\n3. Esfera, con foto',
  )
})

test('el mensaje conserva las opciones y el tamaño de una frase impresa', () => {
  const slots = createEmptySlots()
  slots[0] = {
    id: 'frase', designId: 'liston-frase', overrides: {
      'pattern-patron-mascota': { kind: 'pattern', optionId: 'verde-heno' },
      'color-marco-figura': { kind: 'color', optionId: 'rojo-navidad' },
      'color-estrella': { kind: 'color', optionId: 'dorado' },
      'text-area-texto-impresion': { kind: 'text', text: 'Hola\nmundo', fontId: 'jolly-scriptble', colorId: 'negro', sizePt: 12 },
    },
  }
  const message = buildLayeredWhatsAppMessage('123', slots)
  expect(message).toContain('texto: Hola\nmundo')
  expect(message).toContain('Color del patrón: verde-heno')
  expect(message).toContain('Color del marco: rojo-navidad')
  expect(message).toContain('Color de la estrella: dorado')
  expect(message).toContain('fuente: jolly-scriptble, color del texto: negro, tamaño: 12 pt')
})
