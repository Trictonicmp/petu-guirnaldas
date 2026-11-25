import { expect, test } from 'bun:test'
import { importCorelSvg, pathsBounds } from '../src/domain/content/corel'

test('pathsBounds calcula el rectángulo de rutas absolutas y relativas', () => {
  expect(pathsBounds(['M10 20L110 20L110 70L10 70Z'])).toEqual({ x: 10, y: 20, width: 100, height: 50 })
  expect(pathsBounds(['M10 20h100v50h-100z'])).toEqual({ x: 10, y: 20, width: 100, height: 50 })
  expect(pathsBounds(['M0 0c10 0 20 10 30 40'])).toEqual({ x: 0, y: 0, width: 30, height: 40 })
})

test('pathsBounds rechaza comandos no soportados', () => {
  expect(pathsBounds(['M0 0A5 5 0 0 1 10 10'])).toBeUndefined()
})

const svg = (guide: string) => `<svg width="10mm" height="10mm" viewBox="0 0 100 100"><g id="base"><path d="M0 0L5 5"/></g>${guide}</svg>`
const spec = {
  id: 't',
  version: 1,
  layers: [
    { sourceId: 'base', layer: { id: 'fixed-base', kind: 'fixed' as const, z: 0 } },
    {
      sourceId: 'texto',
      areaFromSource: true,
      optional: true,
      layer: { id: 'text-a', kind: 'text' as const, z: 1, area: { x: 0, y: 0, width: 1, height: 1 }, maxLength: 10, fontIds: ['f'], colorPaletteId: 'p' },
    },
  ],
}

test('la capa de texto toma su área del grupo guía', () => {
  const result = importCorelSvg(svg('<g id="texto"><path d="M10 20h40v10h-40z"/></g>'), spec)
  expect(result.issues).toEqual([])
  const text = result.template.layers.find((layer) => layer.id === 'text-a')
  expect(text?.kind === 'text' && text.area).toEqual({ x: 10, y: 20, width: 40, height: 10 })
})

test('sin grupo guía la capa de texto opcional se omite sin error', () => {
  const result = importCorelSvg(svg(''), spec)
  expect(result.issues).toEqual([])
  expect(result.template.layers.map((layer) => layer.id)).toEqual(['fixed-base'])
})

test('admite una guía rectangular rotada y escalada, sin aceptar sesgo ni otras capas', () => {
  const glyphSpec = { ...spec, layers: spec.layers.map((entry) => entry.layer.kind === 'text'
    ? { ...entry, layer: { ...entry.layer, fitMode: 'glyph-bounds' as const } } : entry) }
  const guide = '<g id="texto"><rect x="2" y="3" width="10" height="4" transform="matrix(0 -2 3 0 5 30)"/></g>'
  const result = importCorelSvg(svg(guide), glyphSpec)
  expect(result.issues).toEqual([])
  const text = result.template.layers.find((layer) => layer.kind === 'text')
  expect(text?.kind === 'text' && text.area).toEqual({ x: 10, y: 10, width: 20, height: 12 })
  expect(text?.kind === 'text' && text.guideRotation).toBe(-90)
  expect(importCorelSvg(svg(guide.replace('3 0', '3 1')), glyphSpec).issues.some((issue) => issue.code === 'invalid-rect')).toBe(true)
  expect(importCorelSvg(svg(guide), spec).issues.some((issue) => issue.code === 'invalid-guide')).toBe(true)
  expect(importCorelSvg(svg(guide.replace('</g>', '<rect width="1" height="1"/></g>')), glyphSpec).issues.some((issue) => issue.code === 'invalid-guide')).toBe(true)
})

test('invierte el sentido de una guía transformada sin cambiar su área', () => {
  const reversedSpec = { ...spec, layers: spec.layers.map((entry) => entry.layer.kind === 'text'
    ? { ...entry, invertGuide: true, layer: { ...entry.layer, fitMode: 'glyph-bounds' as const } } : entry) }
  const result = importCorelSvg(svg('<g id="texto"><rect x="2" y="3" width="10" height="4" transform="matrix(0 -2 3 0 5 30)"/></g>'), reversedSpec)
  expect(result.issues).toEqual([])
  const text = result.template.layers.find((layer) => layer.kind === 'text')
  expect(text?.kind === 'text' && text.area).toEqual({ x: 10, y: 10, width: 20, height: 12 })
  expect(text?.kind === 'text' && text.guideRotation).toBe(90)
  expect(importCorelSvg(svg('<g id="texto"><rect width="10" height="4"/></g>'), reversedSpec).issues.some((issue) => issue.code === 'invalid-guide')).toBe(true)
})
