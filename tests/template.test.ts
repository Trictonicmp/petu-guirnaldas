import { describe, expect, test } from 'bun:test'
import { validateTemplate } from '../src/domain/template/manifest'
import { hasChangesFromDefaults, needsOptionalCustomization, validateOverrides } from '../src/domain/template/overrides'
import type { Overrides, Palettes, Template } from '../src/domain/template/types'

const palettes: Palettes = {
  metalicos: ['dorado', 'plateado', 'rosa'],
  tipografia: ['blanco', 'negro'],
  telas: ['mascota', 'cuadros'],
}

const area = { x: 0, y: 0, width: 100, height: 40 }

const template = (): Template => ({
  id: 'esfera-navidad',
  version: 1,
  viewBox: '0 0 1282.38 1744.48',
  layers: [
    { id: 'fixed-base', kind: 'fixed', z: 0 },
    { id: 'color-aro', kind: 'color', z: 1, paletteId: 'metalicos', elevation: 1 },
    { id: 'pattern-fondo', kind: 'pattern', z: 2, paletteId: 'telas' },
    { id: 'mask-principal', kind: 'mask', z: 3 },
    { id: 'photo-principal', kind: 'photo', z: 4, area, maskLayerId: 'mask-principal' },
    { id: 'text-nombre', kind: 'text', z: 5, area, maxLength: 12, fontIds: ['lobster'], colorPaletteId: 'tipografia' },
  ],
})

const photo = { kind: 'photo' as const, url: 'https://example.com/a.jpg', transform: { x: 0, y: 0, scale: 1, rotation: 0 } }

const codes = (issues: { code: string }[]) => issues.map((issue) => issue.code)

test('detecta personalizaciones que se perderían al cambiar de diseño', () => {
  const defaults: Overrides = {
    'color-aro': { kind: 'color', optionId: 'dorado' },
    'text-nombre': { kind: 'text', text: '', fontId: 'lobster', colorId: 'blanco' },
  }
  expect(hasChangesFromDefaults({ 'text-nombre': { ...defaults['text-nombre'] }, 'color-aro': { ...defaults['color-aro'] } }, defaults)).toBe(false)
  expect(hasChangesFromDefaults({ ...defaults, 'color-aro': { kind: 'color', optionId: 'plateado' } }, defaults)).toBe(true)
  expect(hasChangesFromDefaults({ ...defaults, 'text-nombre': { kind: 'text', text: 'Ana', fontId: 'lobster', colorId: 'blanco' } }, defaults)).toBe(true)
  expect(hasChangesFromDefaults({ ...defaults, 'photo-principal': photo }, defaults)).toBe(true)
  expect(hasChangesFromDefaults({ 'color-aro': defaults['color-aro'] }, defaults)).toBe(true)
})

describe('optional customization reminders', () => {
  const textLayer = template().layers.find((layer) => layer.kind === 'text')
  const photoLayer = template().layers.find((layer) => layer.kind === 'photo')

  test('only reminds for layers present in the design', () => {
    expect(needsOptionalCustomization(undefined, {})).toBe(false)
    expect(needsOptionalCustomization(textLayer, {})).toBe(true)
    expect(needsOptionalCustomization(photoLayer, {})).toBe(true)
  })

  test('reminds for empty text, including whitespace, and clears for actual text', () => {
    const text = { kind: 'text' as const, text: '', fontId: 'lobster', colorId: 'blanco' }
    expect(needsOptionalCustomization(textLayer, { 'text-nombre': text })).toBe(true)
    expect(needsOptionalCustomization(textLayer, { 'text-nombre': { ...text, text: '   ' } })).toBe(true)
    expect(needsOptionalCustomization(textLayer, { 'text-nombre': { ...text, text: 'Ana' } })).toBe(false)
  })

  test('clears for a photo and returns when it is removed', () => {
    expect(needsOptionalCustomization(photoLayer, { 'photo-principal': photo })).toBe(false)
    expect(needsOptionalCustomization(photoLayer, { 'photo-principal': { ...photo, url: '' } })).toBe(true)
    expect(needsOptionalCustomization(photoLayer, {})).toBe(true)
  })
})

describe('validateTemplate', () => {
  test('accepts a valid template', () => {
    expect(validateTemplate(template(), palettes)).toEqual([])
  })

  test('rejects duplicate ids and z orders', () => {
    const t = template()
    t.layers.push({ id: 'fixed-base', kind: 'fixed', z: 0 })
    expect(codes(validateTemplate(t, palettes))).toEqual(['duplicate-id', 'duplicate-z'])
  })

  test('rejects id/kind mismatch and badly formatted ids', () => {
    const t = template()
    t.layers.push({ id: 'color-extra', kind: 'fixed', z: 9 }, { id: 'Foto_1', kind: 'fixed', z: 10 })
    expect(codes(validateTemplate(t, palettes))).toEqual(['kind-mismatch', 'invalid-id'])
  })

  test('rejects unknown kind', () => {
    const t = template()
    t.layers.push({ id: 'sticker-a', kind: 'sticker', z: 9 } as never)
    expect(codes(validateTemplate(t, palettes))).toEqual(['unknown-kind'])
  })

  test('rejects unknown palettes, missing mask and invalid areas', () => {
    const t = template()
    t.layers = [
      { id: 'color-aro', kind: 'color', z: 1, paletteId: 'nope' },
      { id: 'photo-a', kind: 'photo', z: 2, area: { ...area, width: 0 }, maskLayerId: 'mask-x' },
    ]
    expect(codes(validateTemplate(t, palettes))).toEqual(['unknown-palette', 'invalid-area', 'unknown-mask'])
  })

  test('rejects invalid text layer config', () => {
    const t = template()
    t.layers = [{ id: 'text-a', kind: 'text', z: 1, area, maxLength: 0, fontIds: [], colorPaletteId: 'x' }]
    expect(codes(validateTemplate(t, palettes))).toEqual(['invalid-max-length', 'no-fonts', 'unknown-palette'])
  })

  test('rejects invalid version, viewBox and empty layers', () => {
    const t: Template = { id: 'a', version: 0, viewBox: 'oops', layers: [] }
    expect(codes(validateTemplate(t, palettes))).toEqual(['invalid-version', 'invalid-viewbox', 'no-layers'])
  })
})

describe('validateOverrides', () => {
  test('accepts valid overrides for every editable kind', () => {
    const overrides: Overrides = {
      'color-aro': { kind: 'color', optionId: 'dorado' },
      'pattern-fondo': { kind: 'pattern', optionId: 'cuadros' },
      'text-nombre': { kind: 'text', text: 'MS. SMITH', fontId: 'lobster', colorId: 'blanco' },
      'photo-principal': photo,
    }
    expect(validateOverrides(template(), overrides, palettes)).toEqual([])
  })

  test('accepts an empty override set', () => {
    expect(validateOverrides(template(), {}, palettes)).toEqual([])
  })

  test('rejects unknown and non-editable layers', () => {
    const overrides: Overrides = {
      'color-nope': { kind: 'color', optionId: 'dorado' },
      'fixed-base': { kind: 'color', optionId: 'dorado' },
      'mask-principal': { kind: 'color', optionId: 'dorado' },
    }
    expect(codes(validateOverrides(template(), overrides, palettes))).toEqual(['unknown-layer', 'not-editable', 'not-editable'])
  })

  test('rejects override of the wrong kind', () => {
    expect(codes(validateOverrides(template(), { 'color-aro': { kind: 'pattern', optionId: 'cuadros' } }, palettes))).toEqual(['kind-mismatch'])
  })

  test('rejects options outside the palette', () => {
    const overrides: Overrides = { 'color-aro': { kind: 'color', optionId: 'cuadros' } }
    expect(codes(validateOverrides(template(), overrides, palettes))).toEqual(['invalid-option'])
  })

  test('rejects long text, disallowed font and color', () => {
    const overrides: Overrides = { 'text-nombre': { kind: 'text', text: 'x'.repeat(13), fontId: 'comic', colorId: 'rojo' } }
    expect(codes(validateOverrides(template(), overrides, palettes))).toEqual(['text-too-long', 'invalid-font', 'invalid-option'])
  })

  test('rejects non-https photo urls and invalid transforms', () => {
    const bad = { ...photo, url: 'http://example.com/a.jpg', transform: { x: 0, y: 0, scale: 0, rotation: 0 } }
    expect(codes(validateOverrides(template(), { 'photo-principal': bad }, palettes))).toEqual(['invalid-url', 'invalid-transform'])
    const nan = { ...photo, transform: { x: Number.NaN, y: 0, scale: 1, rotation: 0 } }
    expect(codes(validateOverrides(template(), { 'photo-principal': nan }, palettes))).toEqual(['invalid-transform'])
  })

  test('never rejects photo quality: any scale within bounds and any url size is accepted', () => {
    const small = { ...photo, transform: { x: 5, y: -5, scale: 10, rotation: 180 } }
    expect(validateOverrides(template(), { 'photo-principal': small }, palettes)).toEqual([])
  })
})
