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

export class OrderPreparationError extends Error {}

function photoPositions(slots: LayeredSlot[], photoId: string): string {
  const positions = slots.flatMap((slot, index) =>
    slot && Object.values(slot.overrides).some((value) => value.kind === 'photo' && value.photoId === photoId)
      ? [index + 1] : [])
  return positions.join(', ')
}

export async function prepareOrderSubmission(
  slots: LayeredSlot[],
  templates: ReadonlyMap<string, Template>,
  palettes: Palettes,
  load: typeof loadDraftPhoto = loadDraftPhoto,
): Promise<OrderSubmission> {
  const photoIds = new Set<string>()
  const items = slots.map((slot, index) => {
    if (!slot) throw new Error('El pedido debe tener 10 posiciones configuradas.')
    const template = templates.get(slot.designId)
    if (!template) throw new Error(`No se encontró el diseño ${slot.designId}.`)
    const overrides: Record<string, SubmittedOverride> = {}
    for (const [layerId, override] of Object.entries(slot.overrides)) {
      if (override.kind !== 'photo') {
        overrides[layerId] = structuredClone(override)
        continue
      }
      if (!override.photoId) throw new OrderPreparationError(`Falta la foto original del banderín ${index + 1}. Cierre esta ventana, edite ese banderín y seleccione la foto de nuevo.`)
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
    let saved: Awaited<ReturnType<typeof load>>
    try {
      saved = await load(id)
    } catch (error) {
      console.error('No se pudo leer la foto guardada en el navegador:', error)
      throw new OrderPreparationError('No se pudieron leer las fotos guardadas en este navegador. Compruebe que el almacenamiento esté disponible y vuelva a intentarlo.')
    }
    const positions = photoPositions(slots, id)
    const action = `Cierre esta ventana y vuelva a seleccionar la foto en los banderines indicados (${positions}).`
    if (!saved) throw new OrderPreparationError(`Falta una foto original. ${action}`)
    if (!PHOTO_TYPES.has(saved.original.type)) throw new OrderPreparationError(`La foto de los banderines ${positions} debe ser JPG, PNG o WebP. ${action}`)
    if (!saved.original.size || saved.original.size > MAX_PHOTO_BYTES) {
      throw new OrderPreparationError(`La foto de los banderines ${positions} está vacía o supera los 15 MB. ${action}`)
    }
    photos.set(id, saved.original)
  }
  return { items, photos }
}
