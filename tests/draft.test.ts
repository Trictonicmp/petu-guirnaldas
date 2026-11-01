import { describe, expect, test } from 'bun:test'
import { LEGACY_COLLECTION_ID } from '../src/domain/collection/legacyCollection'
import { createEmptyGarlandSlots } from '../src/domain/garland/rules'
import { clearDraft, draftKey, loadDraft, saveDraft } from '../src/services/draftStorage'

const memoryStorage = () => {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

const withItem = (designId = 'schnauzer') => {
  const items = createEmptyGarlandSlots()
  items[2] = { id: 'a', shape: 'semi-circle', designId, colorId: 'rosa' }
  return items
}

describe('draft storage', () => {
  test('saves and loads one draft per collection', () => {
    const storage = memoryStorage()
    saveDraft('navidad-2026', { items: withItem('gato'), orderNumber: 'A-1' }, storage)
    saveDraft('cumple', { items: withItem('pug'), orderNumber: '' }, storage)

    expect(loadDraft('navidad-2026', storage)?.items[2]?.designId).toBe('gato')
    expect(loadDraft('navidad-2026', storage)?.orderNumber).toBe('A-1')
    expect(loadDraft('cumple', storage)?.items[2]?.designId).toBe('pug')
    expect(loadDraft('otra', storage)).toBeUndefined()
  })

  test('an empty garland removes the draft', () => {
    const storage = memoryStorage()
    saveDraft('navidad-2026', { items: withItem(), orderNumber: '' }, storage)
    expect(storage.data.has(draftKey('navidad-2026'))).toBe(true)
    saveDraft('navidad-2026', { items: createEmptyGarlandSlots(), orderNumber: '' }, storage)
    expect(storage.data.has(draftKey('navidad-2026'))).toBe(false)
  })

  test('ignores corrupt data', () => {
    const storage = memoryStorage()
    storage.setItem(draftKey('navidad-2026'), '{no es json')
    expect(loadDraft('navidad-2026', storage)).toBeUndefined()
  })

  test('Día de Muertos recovers the state saved before collections existed', () => {
    const storage = memoryStorage()
    storage.setItem('petu-garland-config', JSON.stringify({ state: { items: withItem(), orderNumber: 'Z' }, version: 2 }))
    expect(loadDraft(LEGACY_COLLECTION_ID, storage)?.orderNumber).toBe('Z')
    expect(loadDraft('navidad-2026', storage)).toBeUndefined()

    clearDraft(LEGACY_COLLECTION_ID, storage)
    expect(loadDraft(LEGACY_COLLECTION_ID, storage)).toBeUndefined()
  })

  test('a storage that throws does not break saving', () => {
    const broken = { getItem: () => null, removeItem: () => undefined, setItem: () => { throw new Error('quota') } }
    expect(() => saveDraft('navidad-2026', { items: withItem(), orderNumber: '' }, broken)).not.toThrow()
  })
})
