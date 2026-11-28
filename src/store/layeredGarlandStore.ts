import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { availableChristmasDesigns, defaultOverrides } from '../domain/content/designs'
import { createEmptySlots, MAX_LAYERED_BANDERINES, type LayeredItem, type LayeredSlot } from '../domain/garland/layered'
import type { LayerOverride, Overrides } from '../domain/template/types'

const STORAGE_KEY = 'petu-garland-layers'

type LayeredGarlandState = {
  slots: LayeredSlot[]
  orderNumber: string
  /** Crea un banderín con el primer diseño y sus colores por defecto. */
  addItem: (index: number) => void
  setDesign: (index: number, designId: string) => void
  setOverrides: (index: number, overrides: Overrides) => void
  duplicateItem: (index: number) => number | undefined
  removeItem: (index: number) => void
  resetGarland: () => void
  setOrderNumber: (value: string) => void
}

type PersistedLayeredGarlandState = Pick<LayeredGarlandState, 'slots' | 'orderNumber'>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

function isLayerOverride(value: unknown): value is LayerOverride {
  if (!isRecord(value)) return false
  if (value.kind === 'color' || value.kind === 'pattern') return typeof value.optionId === 'string'
  if (value.kind === 'text') {
    return typeof value.text === 'string'
      && typeof value.fontId === 'string'
      && typeof value.colorId === 'string'
      && (value.sizePt === undefined || isFiniteNumber(value.sizePt))
  }
  if (value.kind === 'photo') {
    const transform = value.transform
    return typeof value.url === 'string'
      && isRecord(transform)
      && isFiniteNumber(transform.x)
      && isFiniteNumber(transform.y)
      && isFiniteNumber(transform.scale)
      && isFiniteNumber(transform.rotation)
      && (value.aspect === undefined || isFiniteNumber(value.aspect))
      && (value.sourceWidth === undefined || isFiniteNumber(value.sourceWidth))
      && (value.photoId === undefined || typeof value.photoId === 'string')
  }
  return false
}

function isLayeredItem(value: unknown): value is LayeredItem {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.designId === 'string'
    && isRecord(value.overrides)
    && Object.values(value.overrides).every(isLayerOverride)
}

function isPersistedLayeredGarlandState(value: unknown): value is PersistedLayeredGarlandState {
  return isRecord(value)
    && typeof value.orderNumber === 'string'
    && Array.isArray(value.slots)
    && value.slots.length === MAX_LAYERED_BANDERINES
    && value.slots.every((slot) => slot === null || isLayeredItem(slot))
}

export function migrateLayeredGarlandState(value: unknown, version: number): PersistedLayeredGarlandState {
  if (!isPersistedLayeredGarlandState(value)) throw new Error('No se pudo migrar el borrador guardado de la guirnalda.')
  if (version >= 2) return value

  const slots = value.slots.map((slot) => {
    if (!slot) return null
    const overrides = Object.fromEntries(Object.entries(slot.overrides).map(([layerId, override]) => {
      if (override.kind !== 'text' || (override.fontId !== 'guirnaldas' && override.fontId !== 'badger')) {
        return [layerId, override]
      }
      return [layerId, { ...override, fontId: slot.designId === 'liston-frase' ? 'jolly-scriptble' : 'thick' }]
    }))
    return { ...slot, overrides }
  })
  return { ...value, slots }
}

const newItem = (designId: string): LayeredItem => {
  const design = availableChristmasDesigns.find(({ id }) => id === designId)
  if (!design) throw new Error(`Diseño no disponible: ${designId}`)
  return { id: crypto.randomUUID(), designId: design.id, overrides: defaultOverrides(design) }
}

const replaceAt = (slots: LayeredSlot[], index: number, slot: LayeredSlot) =>
  slots.map((current, slotIndex) => slotIndex === index ? slot : current)

export const useLayeredGarlandStore = create<LayeredGarlandState>()(persist((set, get) => ({
  slots: createEmptySlots(),
  orderNumber: '',
  addItem: (index) => {
    if (index < 0 || index >= MAX_LAYERED_BANDERINES || get().slots[index]) return
    set((state) => ({ slots: replaceAt(state.slots, index, newItem(availableChristmasDesigns[0].id)) }))
  },
  setDesign: (index, designId) => {
    const current = get().slots[index]
    if (!current) return
    set((state) => ({ slots: replaceAt(state.slots, index, { ...newItem(designId), id: current.id }) }))
  },
  setOverrides: (index, overrides) => {
    const current = get().slots[index]
    if (!current) return
    set((state) => ({ slots: replaceAt(state.slots, index, { ...current, overrides }) }))
  },
  duplicateItem: (index) => {
    const { slots } = get()
    const source = slots[index]
    const target = slots.findIndex((slot) => slot === null)
    if (!source || target < 0) return undefined
    set({ slots: replaceAt(slots, target, { ...source, id: crypto.randomUUID(), overrides: structuredClone(source.overrides) }) })
    return target
  },
  removeItem: (index) => set((state) => ({ slots: replaceAt(state.slots, index, null) })),
  resetGarland: () => set({ slots: createEmptySlots(), orderNumber: '' }),
  setOrderNumber: (orderNumber) => set({ orderNumber }),
}), {
  name: STORAGE_KEY,
  version: 3,
  partialize: ({ slots, orderNumber }) => ({
    slots: slots.map((slot) => slot && {
      ...slot,
      overrides: Object.fromEntries(Object.entries(slot.overrides).flatMap<[string, LayerOverride]>(([key, value]) => {
        if (value.kind !== 'photo') return [[key, value]]
        return value.photoId ? [[key, { ...value, url: `local:${value.photoId}` }]] : []
      })),
    }),
    orderNumber,
  }),
  migrate: migrateLayeredGarlandState,
}))
