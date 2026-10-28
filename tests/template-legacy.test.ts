import { describe, expect, test } from 'bun:test'
import { hashConfiguration } from '../src/domain/template/hash'
import { legacyItemToConfigured, legacySlotsToConfigured } from '../src/domain/template/legacy'
import { migrateGarlandState } from '../src/domain/garland/migration'
import { parseGarland } from '../src/domain/garland/share'
import { validateOverrides } from '../src/domain/template/overrides'
import type { Overrides, Template } from '../src/domain/template/types'

const photoOverride = { kind: 'photo' as const, url: 'https://x.dev/a.jpg', transform: { x: 1, y: 2, scale: 1, rotation: 0 } }

describe('hashConfiguration', () => {
  const overrides: Overrides = {
    'color-aro': { kind: 'color', optionId: 'dorado' },
    'photo-principal': photoOverride,
  }

  test('is deterministic', () => {
    expect(hashConfiguration('esfera', 1, overrides)).toBe(hashConfiguration('esfera', 1, overrides))
  })

  test('ignores key order at any depth', () => {
    const reordered: Overrides = {
      'photo-principal': { transform: { rotation: 0, scale: 1, y: 2, x: 1 }, url: 'https://x.dev/a.jpg', kind: 'photo' },
      'color-aro': { optionId: 'dorado', kind: 'color' },
    }
    expect(hashConfiguration('esfera', 1, reordered)).toBe(hashConfiguration('esfera', 1, overrides))
  })

  test('changes when template, version or any override changes', () => {
    const base = hashConfiguration('esfera', 1, overrides)
    expect(hashConfiguration('otra', 1, overrides)).not.toBe(base)
    expect(hashConfiguration('esfera', 2, overrides)).not.toBe(base)
    expect(hashConfiguration('esfera', 1, { ...overrides, 'color-aro': { kind: 'color', optionId: 'plateado' } })).not.toBe(base)
    expect(hashConfiguration('esfera', 1, { ...overrides, 'photo-principal': { ...photoOverride, transform: { x: 1, y: 2, scale: 1.01, rotation: 0 } } })).not.toBe(base)
  })

  test('empty overrides are valid and stable', () => {
    expect(hashConfiguration('esfera', 1, {})).toMatch(/^esfera@1-[0-9a-f]{14}$/)
  })
})

describe('legacy migration to layered items', () => {
  const item = { id: 'a1', shape: 'semi-circle' as const, designId: 'schnauzer', colorId: 'rosa' }

  test('maps shape, design and color to a legacy template with a color override', () => {
    expect(legacyItemToConfigured(item)).toEqual({
      id: 'a1',
      templateId: 'legacy-schnauzer-semi-circle',
      version: 1,
      overrides: { 'color-banderin': { kind: 'color', optionId: 'rosa' } },
    })
  })

  test('maps customization name to a text override and ignores blank names', () => {
    const named = legacyItemToConfigured({ ...item, customization: { name: '  Luna ' } })
    expect(named.overrides['text-nombre']).toEqual({ kind: 'text', text: 'Luna', fontId: 'guirnaldas', colorId: 'blanco' })
    expect(legacyItemToConfigured({ ...item, customization: { name: '   ' } }).overrides['text-nombre']).toBeUndefined()
  })

  test('preserves empty slots and order', () => {
    const result = legacySlotsToConfigured([null, item, null])
    expect(result.map((slot) => slot?.id ?? null)).toEqual([null, 'a1', null])
  })

  test('migrated overrides pass validation against a matching legacy template', () => {
    const template: Template = {
      id: 'legacy-schnauzer-semi-circle',
      version: 1,
      viewBox: '0 0 100 100',
      layers: [
        { id: 'color-banderin', kind: 'color', z: 1, paletteId: 'colores' },
        { id: 'text-nombre', kind: 'text', z: 2, area: { x: 0, y: 0, width: 10, height: 5 }, maxLength: 20, fontIds: ['guirnaldas'], colorPaletteId: 'texto' },
      ],
    }
    const configured = legacyItemToConfigured({ ...item, customization: { name: 'Luna' } })
    expect(validateOverrides(template, configured.overrides, { colores: ['rosa'], texto: ['blanco'] })).toEqual([])
  })

  test('old share links and persisted states still parse and migrate end to end', () => {
    const slots = parseGarland('s:schnauzer:rosa:Luna,_,_,_,_,_,_,_,_,_')!
    const configured = legacySlotsToConfigured(slots)
    expect(configured[0]?.templateId).toBe('legacy-schnauzer-semi-circle')
    expect(configured[0]?.overrides['text-nombre']).toMatchObject({ text: 'Luna' })

    const persisted = migrateGarlandState({ items: [{ id: 'x', shape: 'rectangle', designId: 'huesos', colorId: 'rosa', quantity: 2 }] })
    expect(legacySlotsToConfigured(persisted.items).filter(Boolean)).toHaveLength(2)
  })
})
