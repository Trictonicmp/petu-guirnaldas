import { LEGACY_COLLECTION_ID } from '../domain/collection/legacyCollection'
import { migrateGarlandState } from '../domain/garland/migration'
import { getConfiguredCount } from '../domain/garland/rules'
import type { GarlandSlot } from '../domain/garland/types'

export type GarlandDraft = { items: GarlandSlot[]; orderNumber: string }

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const DRAFT_VERSION = 2
// Clave del estado persistido antes de las colecciones; solo se lee para Día de Muertos.
const LEGACY_STORAGE_KEY = 'petu-garland-config'

export const draftKey = (collectionSlug: string) => `petu-draft:${collectionSlug}`

const getStorage = (): DraftStorage | undefined => (typeof localStorage === 'undefined' ? undefined : localStorage)

const parse = (raw: string | null): unknown => {
  if (!raw) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

const toDraft = (state: unknown): GarlandDraft | undefined => {
  try {
    const { items, orderNumber } = migrateGarlandState(state)
    return getConfiguredCount(items) > 0 ? { items, orderNumber: orderNumber ?? '' } : undefined
  } catch {
    return undefined
  }
}

export function loadDraft(collectionSlug: string, storage = getStorage()): GarlandDraft | undefined {
  if (!storage) return undefined
  const saved = parse(storage.getItem(draftKey(collectionSlug)))
  if (saved) return toDraft((saved as { state?: unknown }).state)

  if (collectionSlug !== LEGACY_COLLECTION_ID) return undefined
  return toDraft((parse(storage.getItem(LEGACY_STORAGE_KEY)) as { state?: unknown } | undefined)?.state)
}

// Un borrador sin banderines no se guarda: equivale a empezar de cero.
export function saveDraft(collectionSlug: string, draft: GarlandDraft, storage = getStorage()) {
  if (!storage) return
  if (getConfiguredCount(draft.items) === 0) {
    clearDraft(collectionSlug, storage)
    return
  }
  try {
    storage.setItem(draftKey(collectionSlug), JSON.stringify({ version: DRAFT_VERSION, state: draft, savedAt: Date.now() }))
  } catch {
    // Cuota llena o modo privado: el borrador es un extra, no debe romper la edición.
  }
}

export function clearDraft(collectionSlug: string, storage = getStorage()) {
  if (!storage) return
  storage.removeItem(draftKey(collectionSlug))
  if (collectionSlug === LEGACY_COLLECTION_ID) storage.removeItem(LEGACY_STORAGE_KEY)
}
