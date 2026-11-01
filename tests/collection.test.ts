import { describe, expect, test } from 'bun:test'
import {
  createEmptyGarland,
  findCollectionBySlug,
  placeBanderin,
  validateCollections,
  validateGarlandMembership,
  type Collection,
} from '../src/domain/collection/collection'
import { getMissingCapabilities, validateTemplate } from '../src/domain/template/manifest'
import type { ConfiguredBanderin, Palettes, Template } from '../src/domain/template/types'

const palettes: Palettes = { papeles: ['verde'], metalicos: ['rojo-metalico'] }
const area = { x: 0, y: 0, width: 10, height: 10 }

const template = (): Template => ({
  id: 'esfera-navidad',
  version: 1,
  viewBox: '0 0 100 100',
  layers: [
    { id: 'fixed-base', kind: 'fixed', z: 0 },
    { id: 'color-verde', kind: 'color', z: 1, paletteId: 'papeles' },
    { id: 'color-mono', kind: 'color', z: 2, paletteId: 'metalicos' },
    { id: 'mask-foto', kind: 'mask', z: 3 },
    { id: 'photo-foto', kind: 'photo', z: 4, area, maskLayerId: 'mask-foto' },
  ],
  capabilities: [
    { id: 'colores', kind: 'color', label: 'Colores', layerIds: ['color-verde', 'color-mono'] },
    { id: 'foto', kind: 'photo', label: 'Foto', layerIds: ['photo-foto'], required: true },
  ],
})

const codes = (issues: { code: string }[]) => issues.map((issue) => issue.code)

describe('capabilities', () => {
  test('accepts a valid template and templates without capabilities', () => {
    expect(validateTemplate(template(), palettes)).toEqual([])
    const legacy = template()
    delete legacy.capabilities
    expect(validateTemplate(legacy, palettes)).toEqual([])
  })

  test('detects unknown layers, kind mismatch, duplicates and uncovered layers', () => {
    const t = template()
    t.capabilities = [
      { id: 'a', kind: 'color', label: 'A', layerIds: ['color-verde', 'nope-x'] },
      { id: 'a', kind: 'text', label: 'B', layerIds: ['color-verde'] },
    ]
    expect(codes(validateTemplate(t, palettes))).toEqual([
      'unknown-layer',
      'duplicate-capability',
      'capability-kind-mismatch',
      'layer-in-two-capabilities',
      'uncovered-layer',
      'uncovered-layer',
    ])
  })

  test('photo and text capabilities control a single layer', () => {
    const t = template()
    t.capabilities![1] = { id: 'foto', kind: 'photo', label: 'Foto', layerIds: ['photo-foto', 'photo-foto'] }
    expect(codes(validateTemplate(t, palettes))).toContain('single-layer-only')
  })

  test('reports missing required capabilities', () => {
    const t = template()
    expect(getMissingCapabilities(t, {}).map((c) => c.id)).toEqual(['foto'])
    const overrides = { 'photo-foto': { kind: 'photo' as const, url: 'https://x.test/a.jpg', transform: { x: 0, y: 0, scale: 1, rotation: 0 } } }
    expect(getMissingCapabilities(t, overrides)).toEqual([])
  })
})

const collection = (overrides: Partial<Collection> = {}): Collection => ({
  id: 'navidad-2026',
  slug: 'navidad-2026',
  name: 'Navidad 2026',
  description: '',
  published: true,
  templateIds: ['esfera-navidad'],
  ...overrides,
})

const banderin = (templateId: string): ConfiguredBanderin => ({ id: 'b1', templateId, version: 1, overrides: {} })

describe('collections', () => {
  test('validates slug and duplicates', () => {
    expect(validateCollections([collection()])).toEqual([])
    expect(codes(validateCollections([collection(), collection({ id: 'otra' }), collection({ id: 'x', slug: 'Bad Slug' })]))).toEqual(['duplicate-slug', 'invalid-slug'])
    expect(codes(validateCollections([collection({ templateIds: [] })]))).toEqual(['empty-published'])
  })

  test('resolves only published collections by slug', () => {
    expect(findCollectionBySlug([collection()], 'navidad-2026')?.id).toBe('navidad-2026')
    expect(findCollectionBySlug([collection({ published: false })], 'navidad-2026')).toBeUndefined()
    expect(findCollectionBySlug([collection()], 'nope')).toBeUndefined()
  })

  test('a foreign template cannot be added to the garland', () => {
    const c = collection()
    const garland = createEmptyGarland('g1', c.id)
    expect(garland.items).toHaveLength(10)

    expect(placeBanderin(garland, c, 0, banderin('otro-template'))).toEqual({ ok: false, code: 'foreign-template' })
    expect(placeBanderin(garland, c, 10, banderin('esfera-navidad'))).toEqual({ ok: false, code: 'invalid-slot' })
    expect(placeBanderin(garland, collection({ id: 'x' }), 0, null)).toEqual({ ok: false, code: 'collection-mismatch' })

    const placed = placeBanderin(garland, c, 3, banderin('esfera-navidad'))
    expect(placed.ok && placed.garland.items[3]?.templateId).toBe('esfera-navidad')
    expect(garland.items[3]).toBeNull()
  })

  test('validates membership of an existing garland', () => {
    const c = collection()
    const garland = createEmptyGarland('g1', c.id)
    garland.items[0] = banderin('ajeno')
    expect(codes(validateGarlandMembership(garland, c))).toEqual(['foreign-template'])
    expect(codes(validateGarlandMembership({ ...garland, items: [] }, c))).toEqual(['invalid-slot-count'])
  })
})
