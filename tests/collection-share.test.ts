import { expect, test } from 'bun:test'
import { buildGarlandShareUrl, parseGarland, serializeGarland } from '../src/legacy/domain/garland/share'
import { createEmptyGarlandSlots } from '../src/legacy/domain/garland/rules'

test('el enlace de Día de Muertos conserva las posiciones y caracteres especiales', () => {
  const slots = createEmptyGarlandSlots()
  slots[0] = { id: 'one', shape: 'semi-circle', designId: 'nombre', colorId: 'rosa', customization: { name: 'Luna: Ñ' } }
  const encoded = serializeGarland(slots)!
  expect(parseGarland(encoded)?.[0]).toMatchObject({ designId: 'nombre', customization: { name: 'Luna: Ñ' } })
  expect(buildGarlandShareUrl('https://petu.example', slots)).toBe(`https://petu.example/dia-de-muertos-2026?g=${encodeURIComponent(encoded)}`)
})

test('rechaza enlaces corruptos sin cargar parcialmente la guirnalda', () => {
  expect(parseGarland('s:huesos:rosa,s:no-existe:rosa,_,_,_,_,_,_,_,_')).toBeUndefined()
  expect(parseGarland('s:nombre:rosa:%XX,_,_,_,_,_,_,_,_,_')).toBeUndefined()
  expect(parseGarland('s:huesos:rosa:extra:ignorado,_,_,_,_,_,_,_,_,_')).toBeUndefined()
  expect(parseGarland('s:huesos:rosa,_,_,_,_,_,_,_,_')).toBeUndefined()
})
