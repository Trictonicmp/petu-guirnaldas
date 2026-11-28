import type { Overrides } from '../template/types'

export const MAX_LAYERED_BANDERINES = 10

export type LayeredItem = {
  id: string
  designId: string
  overrides: Overrides
}

export type LayeredSlot = LayeredItem | null

export const createEmptySlots = (): LayeredSlot[] => Array(MAX_LAYERED_BANDERINES).fill(null)

export const countConfigured = (slots: LayeredSlot[]) => slots.filter((slot) => slot !== null).length

export const isGarlandComplete = (slots: LayeredSlot[]) =>
  slots.length === MAX_LAYERED_BANDERINES && countConfigured(slots) === MAX_LAYERED_BANDERINES

/** Las fotos viven en memoria (blob:) y no sobreviven a una recarga. */
export function withoutPhotos(overrides: Overrides): Overrides {
  return Object.fromEntries(Object.entries(overrides).filter(([, override]) => override.kind !== 'photo'))
}
