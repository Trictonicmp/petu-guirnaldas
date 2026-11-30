import type { LayeredSlot } from '../domain/garland/layered'
import { validateSubmittedOrder } from '../domain/order/validateOrder'
import type { LayerOverride, Palettes, Template } from '../domain/template/types'
import { prepareEditPhoto } from './photoImport'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export class OrderPhotoRecoveryError extends Error {
  constructor(public positions: number[], cause: unknown) {
    super('No se pudo cargar una foto del pedido.', { cause })
  }
}

async function loadPreview(url: string): Promise<string | undefined> {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) })
  if (response.status === 404 || response.status === 410) return undefined
  if (!response.ok) throw new Error('No se pudo cargar una foto del pedido.')
  const blob = await response.blob()
  return (await prepareEditPhoto(new File([blob], 'foto', { type: blob.type }))).url
}

export async function recoverOrder(
  input: unknown,
  templates: ReadonlyMap<string, Template>,
  palettes: Palettes,
  supabaseUrl: string,
  preview: (url: string) => Promise<string | undefined> = loadPreview,
  onPhotoProgress?: (current: number, total: number) => void,
): Promise<{ slots: LayeredSlot[]; originalSlots: LayeredSlot[]; photoUrls: (string | undefined)[]; missingPhotos: boolean }> {
  if (!Array.isArray(input)) throw new Error('El pedido guardado no es válido.')
  const photoIds = new Map<string, string>()
  const photos = new Map<string, string>()
  const origin = new URL(supabaseUrl).origin
  const converted = input.map((item: unknown) => {
    if (!isRecord(item) || !isRecord(item.overrides)) throw new Error('El pedido guardado no es válido.')
    const overrides = Object.fromEntries(Object.entries(item.overrides).map(([key, value]) => {
      if (!isRecord(value) || value.kind !== 'photo') return [key, value]
      if (Object.keys(value).some((name) => !['kind', 'url', 'transform', 'aspect', 'sourceWidth'].includes(name)) ||
          typeof value.url !== 'string') throw new Error('La referencia de foto no es válida.')
      const url = new URL(value.url)
      if (url.origin !== origin || url.search || url.hash ||
          !/^\/storage\/v1\/object\/public\/order-photos\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(url.pathname)) {
        throw new Error('La referencia de foto no es válida.')
      }
      let photoId = photoIds.get(url.href)
      if (!photoId) {
        photoId = crypto.randomUUID()
        photoIds.set(url.href, photoId)
        photos.set(photoId, url.href)
      }
      const { url: _url, ...rest } = value
      return [key, { ...rest, photoId }]
    }))
    return { ...item, overrides }
  })
  const items = validateSubmittedOrder(converted, templates, palettes, photos)
  const originalSlots = items.map((item) => ({ id: item.id, designId: item.templateId, overrides: item.overrides }))
  const previews = new Map<string, string | undefined>()
  let current = 0
  for (const url of photoIds.keys()) {
    onPhotoProgress?.(++current, photoIds.size)
    try {
      previews.set(url, await preview(url))
    } catch (error) {
      const positions = items.flatMap((item, index) =>
        Object.values(item.overrides).some((value) => value.kind === 'photo' && value.url === url) ? [index + 1] : [])
      throw new OrderPhotoRecoveryError(positions, error)
    }
  }
  let missingPhotos = false
  const photoUrls: (string | undefined)[] = []
  const slots = items.map((item) => {
    let photoUrl: string | undefined
    const overrides = Object.fromEntries(Object.entries(item.overrides).flatMap<[string, LayerOverride]>(([key, value]) => {
      if (value.kind !== 'photo') return [[key, value]]
      const image = previews.get(value.url)
      if (!image) {
        missingPhotos = true
        return []
      }
      photoUrl = value.url
      return [[key, { ...value, url: image }]]
    }))
    photoUrls.push(photoUrl)
    return { id: item.id, designId: item.templateId, overrides }
  })
  return { slots, originalSlots, photoUrls, missingPhotos }
}
