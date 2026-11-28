import { expect, test } from 'bun:test'
import type { LayeredSlot } from '../src/domain/garland/layered'
import { restoreDraftPhotos } from '../src/services/draftPhotos'

const slot = (id: string, photoId: string): NonNullable<LayeredSlot> => ({
  id,
  designId: 'esfera',
  overrides: {
    'photo-foto': { kind: 'photo', photoId, url: `local:${photoId}`, transform: { x: 0, y: 0, scale: 1, rotation: 0 } },
    'color-fondo': { kind: 'color', optionId: 'rosa' },
  },
})

test('restaura una foto compartida sin perder las personalizaciones', async () => {
  let calls = 0
  const result = await restoreDraftPhotos([slot('1', 'foto'), slot('2', 'foto')], async () => {
    calls++
    return { original: new Blob(['original'], { type: 'image/png' }), previewUrl: 'data:image/png;base64,dGVzdA==' }
  })
  expect(calls).toBe(1)
  expect(result.missing).toBe(false)
  expect(result.slots[0]?.overrides['photo-foto']).toMatchObject({ photoId: 'foto', url: 'data:image/png;base64,dGVzdA==' })
  expect(result.slots[1]?.overrides['color-fondo']).toEqual({ kind: 'color', optionId: 'rosa' })
})

test('avisa cuando falta la foto y propaga fallos de almacenamiento sin modificar el borrador', async () => {
  const input = [slot('1', 'foto')]
  const result = await restoreDraftPhotos(input, async () => undefined)
  expect(result.missing).toBe(true)
  expect(result.slots[0]?.overrides['photo-foto']).toBeUndefined()
  expect(input[0].overrides['photo-foto']).toBeDefined()
  await expect(restoreDraftPhotos(input, async () => { throw new Error('almacenamiento no disponible') })).rejects.toThrow('almacenamiento no disponible')
})
