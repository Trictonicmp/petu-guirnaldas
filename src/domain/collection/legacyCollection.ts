import { designs } from '../designs/designs'
import type { GarlandSlot } from '../garland/types'
import { getLegacyTemplateId, legacySlotsToConfigured } from '../template/legacy'
import { createEmptyGarland, type Collection, type ConfiguredGarland } from './collection'

export const LEGACY_COLLECTION_ID = 'dia-de-muertos-2026'

export const legacyCollection = (): Collection => ({
  id: LEGACY_COLLECTION_ID,
  slug: LEGACY_COLLECTION_ID,
  name: 'Día de Muertos 2026',
  description: 'Colección original de banderines.',
  published: true,
  templateIds: designs.flatMap((design) => design.supportedShapes.map((shape) => getLegacyTemplateId(shape, design.id))),
})

// Convierte el modelo viejo (links ?g= y estado persistido) a una guirnalda de la colección legacy.
export function legacySlotsToGarland(slots: GarlandSlot[], id: string, collectionId = LEGACY_COLLECTION_ID): ConfiguredGarland {
  const configured = legacySlotsToConfigured(slots)
  const garland = createEmptyGarland(id, collectionId)
  return { ...garland, items: garland.items.map((_, index) => configured[index] ?? null) }
}

// Destino de "/": la colección publicada más reciente según el orden del catálogo (la última).
export const resolveCurrentCollection = (collections: Collection[]) => collections.filter((collection) => collection.published).at(-1)
