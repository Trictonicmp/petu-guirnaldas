import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { availableChristmasDesigns, defaultOverrides } from '../domain/content/designs'
import { createEmptySlots, MAX_LAYERED_BANDERINES, withoutPhotos, type LayeredItem, type LayeredSlot } from '../domain/garland/layered'
import type { Overrides } from '../domain/template/types'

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
  version: 1,
  partialize: ({ slots, orderNumber }) => ({
    slots: slots.map((slot) => slot && { ...slot, overrides: withoutPhotos(slot.overrides) }),
    orderNumber,
  }),
}))
