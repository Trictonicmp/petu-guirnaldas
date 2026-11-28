import type { LayeredSlot } from '../domain/garland/layered'
import { validateSubmittedOrder } from '../domain/order/validateOrder'
import type { LayerOverride, Palettes, PhotoTransform, Template } from '../domain/template/types'
import { loadDraftPhoto } from './draftPhotos'

type SubmittedOverride =
  | Exclude<LayerOverride, { kind: 'photo' }>
  | { kind: 'photo'; photoId: string; transform: PhotoTransform; aspect?: number; sourceWidth?: number }

export type OrderSubmission = {
  items: { id: string; templateId: string; version: number; overrides: Record<string, SubmittedOverride> }[]
  photos: Map<string, Blob>
}

const MAX_PHOTO_BYTES = 15 * 1024 * 1024
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export async function prepareOrderSubmission(
  slots: LayeredSlot[],
  templates: ReadonlyMap<string, Template>,
  palettes: Palettes,
  load: typeof loadDraftPhoto = loadDraftPhoto,
): Promise<OrderSubmission> {
  const photoIds = new Set<string>()
  const items = slots.map((slot) => {
    if (!slot) throw new Error('El pedido debe tener 10 posiciones configuradas.')
    const template = templates.get(slot.designId)
    if (!template) throw new Error(`No se encontró el diseño ${slot.designId}.`)
    const overrides: Record<string, SubmittedOverride> = {}
    for (const [layerId, override] of Object.entries(slot.overrides)) {
      if (override.kind !== 'photo') {
        overrides[layerId] = structuredClone(override)
        continue
      }
      if (!override.photoId) throw new Error('Falta el original de una foto. Vuelve a seleccionarla.')
      photoIds.add(override.photoId)
      const { photoId, transform, aspect, sourceWidth } = override
      overrides[layerId] = {
        kind: 'photo', photoId, transform: { ...transform },
        ...(aspect === undefined ? {} : { aspect }),
        ...(sourceWidth === undefined ? {} : { sourceWidth }),
      }
    }
    return { id: slot.id, templateId: template.id, version: template.version, overrides }
  })

  const placeholders = new Map([...photoIds].map((id) => [id, 'https://placeholder.invalid/photo']))
  validateSubmittedOrder(items, templates, palettes, placeholders)

  const photos = new Map<string, Blob>()
  for (const id of photoIds) {
    const saved = await load(id)
    if (!saved) throw new Error('Falta el original de una foto. Vuelve a seleccionarla.')
    if (!PHOTO_TYPES.has(saved.original.type)) throw new Error('La foto debe ser JPG, PNG o WebP.')
    if (!saved.original.size || saved.original.size > MAX_PHOTO_BYTES) {
      throw new Error('La foto debe tener contenido y pesar como máximo 15 MB.')
    }
    photos.set(id, saved.original)
  }
  return { items, photos }
}
