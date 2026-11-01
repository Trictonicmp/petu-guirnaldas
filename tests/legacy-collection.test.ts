import { describe, expect, test } from 'bun:test'
import { validateCollections, validateGarlandMembership } from '../src/domain/collection/collection'
import { LEGACY_COLLECTION_ID, legacyCollection, legacySlotsToGarland, resolveCurrentCollection } from '../src/domain/collection/legacyCollection'
import { migrateGarlandState } from '../src/domain/garland/migration'
import { parseGarland } from '../src/domain/garland/share'

describe('legacy collection', () => {
  test('is a valid published collection covering every design and shape', () => {
    const collection = legacyCollection()
    expect(validateCollections([collection])).toEqual([])
    expect(collection.templateIds).toContain('legacy-schnauzer-semi-circle')
    expect(collection.templateIds).toContain('legacy-diademuertos-rectangle')
    expect(collection.templateIds).not.toContain('legacy-diademuertos-semi-circle')
  })

  test('an old ?g= link becomes a valid garland of the legacy collection', () => {
    const slots = parseGarland('s:nombre:rosa:Luna,_,_,r:diademuertos:rosa,_,_,_,_,_,_')!
    const garland = legacySlotsToGarland(slots, 'g1')
    expect(garland.collectionId).toBe(LEGACY_COLLECTION_ID)
    expect(garland.items).toHaveLength(10)
    expect(garland.items[3]?.templateId).toBe('legacy-diademuertos-rectangle')
    expect(validateGarlandMembership(garland, legacyCollection())).toEqual([])
  })

  test('persisted state with quantities migrates into a valid garland', () => {
    const state = migrateGarlandState({ items: [{ id: 'x', shape: 'rectangle', designId: 'huesos', colorId: 'rosa', quantity: 2 }] })
    const garland = legacySlotsToGarland(state.items, 'g2')
    expect(garland.items.filter(Boolean)).toHaveLength(2)
  })
})

describe('resolveCurrentCollection', () => {
  const make = (id: string, published: boolean) => ({ ...legacyCollection(), id, slug: id, published })

  test('picks the latest published collection', () => {
    expect(resolveCurrentCollection([make('a', true), make('b', true), make('c', false)])?.id).toBe('b')
  })

  test('returns undefined when nothing is published', () => {
    expect(resolveCurrentCollection([make('a', false)])).toBeUndefined()
  })
})
