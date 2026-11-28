import type { LayeredSlot } from '../domain/garland/layered'
import { MAX_LAYERED_BANDERINES } from '../domain/garland/layered'
import { validateOverrides } from '../domain/template/overrides'
import type { ConfiguredBanderin, Palettes, Template } from '../domain/template/types'

export type OrderSlots = (ConfiguredBanderin | null)[]

export const MAX_ORDER_SLOTS = 10
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024
export const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export type OrderRepository = {
  saveOrder(slots: OrderSlots): Promise<string>
  loadOrder(id: string): Promise<OrderSlots | undefined>
  uploadPhoto(file: Blob): Promise<string>
}

export class OrderError extends Error {
  constructor(public code: 'empty' | 'too-many-slots' | 'invalid-order' | 'photo-type' | 'photo-size' | 'network', message: string) {
    super(message)
  }
}

export function prepareOrderSlots(
  slots: LayeredSlot[],
  templates: Readonly<Record<string, Template>>,
  palettes: Palettes,
): OrderSlots {
  if (slots.length !== MAX_LAYERED_BANDERINES || slots.some((slot) => slot === null)) {
    throw new OrderError('invalid-order', 'El pedido debe tener 10 posiciones configuradas.')
  }
  return slots.map((slot) => {
    if (!slot) throw new OrderError('invalid-order', 'El pedido contiene una posición vacía.')
    const template = templates[slot.designId]
    if (!template || template.id !== slot.designId || !Number.isInteger(template.version) || template.version < 1) {
      throw new OrderError('invalid-order', `No se encontró una versión válida del diseño ${slot.designId}.`)
    }
    const issues = validateOverrides(template, slot.overrides, palettes)
    if (issues.length) throw new OrderError('invalid-order', `La configuración de ${slot.designId} no es válida: ${issues[0].message}`)
    return { id: slot.id, templateId: template.id, version: template.version, overrides: structuredClone(slot.overrides) }
  })
}

export function assertValidOrder(slots: OrderSlots) {
  if (slots.length > MAX_ORDER_SLOTS) throw new OrderError('too-many-slots', `An order has at most ${MAX_ORDER_SLOTS} slots`)
  if (!slots.some(Boolean)) throw new OrderError('empty', 'Order has no configured items')
}

export function assertValidPhoto(file: Blob) {
  if (!(file.type in PHOTO_TYPES)) throw new OrderError('photo-type', 'Only JPEG, PNG or WebP photos are accepted')
  if (file.size > MAX_PHOTO_BYTES) throw new OrderError('photo-size', 'Photo exceeds the 3 MB limit; resize it before uploading')
}

type RpcResult = { data: unknown; error: { message: string } | null }
type StorageResult = { error: { message: string } | null }

// Subconjunto de SupabaseClient que usamos; permite inyectar un doble en pruebas.
export type SupabaseLike = {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<RpcResult>
  storage: {
    from(bucket: string): {
      upload(path: string, file: Blob, options: { contentType: string; upsert: boolean }): PromiseLike<StorageResult>
      getPublicUrl(path: string): { data: { publicUrl: string } }
    }
  }
}

export function createSupabaseOrderRepository(client: SupabaseLike, newId: () => string = () => crypto.randomUUID()): OrderRepository {
  return {
    async saveOrder(slots) {
      assertValidOrder(slots)
      const { data, error } = await client.rpc('create_order', { p_items: slots })
      if (error || typeof data !== 'string') throw new OrderError('network', error?.message ?? 'Could not save order')
      return data
    },
    async loadOrder(id) {
      const { data, error } = await client.rpc('get_order', { p_id: id })
      if (error) throw new OrderError('network', error.message)
      return Array.isArray(data) ? (data as OrderSlots) : undefined
    },
    async uploadPhoto(file) {
      assertValidPhoto(file)
      const path = `${newId()}.${PHOTO_TYPES[file.type]}`
      const bucket = client.storage.from('photos')
      const { error } = await bucket.upload(path, file, { contentType: file.type, upsert: false })
      if (error) throw new OrderError('network', error.message)
      return bucket.getPublicUrl(path).data.publicUrl
    },
  }
}

export function createMemoryOrderRepository(): OrderRepository & { orders: Map<string, OrderSlots> } {
  const orders = new Map<string, OrderSlots>()
  let counter = 0
  return {
    orders,
    async saveOrder(slots) {
      assertValidOrder(slots)
      counter += 1
      const id = `mem${String(counter).padStart(13, '0')}`
      orders.set(id, structuredClone(slots))
      return id
    },
    async loadOrder(id) {
      const found = orders.get(id)
      return found ? structuredClone(found) : undefined
    },
    async uploadPhoto(file) {
      assertValidPhoto(file)
      counter += 1
      return `https://memory.test/photos/${counter}.${PHOTO_TYPES[file.type]}`
    },
  }
}
