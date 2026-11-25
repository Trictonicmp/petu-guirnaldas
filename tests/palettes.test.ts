import { describe, expect, test } from 'bun:test'
import { composeSvg } from '../src/domain/render/compose'
import { toPalettes, type FillDef } from '../src/domain/render/fills'
import { defaultRenderContext } from '../src/domain/render/palettes'
import { editorFonts } from '../src/services/banderinPreview'
import { validateOverrides } from '../src/domain/template/overrides'
import { validateTemplate } from '../src/domain/template/manifest'
import type { Template } from '../src/domain/template/types'

const HEX = /^#[0-9A-F]{6}$/i
const allFills = Object.entries(defaultRenderContext.swatches).flatMap(([paletteId, options]) =>
  Object.entries(options).map(([optionId, fill]) => ({ paletteId, optionId, fill })),
)

const colorsOf = (fill: FillDef) => (fill.type === 'solid' ? [fill.color] : fill.stops.map((stop) => stop.color))

describe('default palettes', () => {
  test('every palette has options and ids follow lowercase-hyphen format', () => {
    const palettes = toPalettes(defaultRenderContext)
    expect(Object.keys(palettes)).toEqual(expect.arrayContaining(['metalicos', 'papeles', 'telas', 'tipografia']))
    for (const options of Object.values(palettes)) {
      expect(options.length).toBeGreaterThan(0)
      for (const id of options) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    }
  })

  test('all fill colors are valid hex', () => {
    for (const { fill } of allFills) for (const color of colorsOf(fill)) expect(color).toMatch(HEX)
  })

  test('gradients have ascending offsets from 0 to 1', () => {
    for (const { fill } of allFills) {
      if (fill.type !== 'gradient') continue
      const offsets = fill.stops.map((stop) => stop.offset)
      expect(offsets[0]).toBe(0)
      expect(offsets.at(-1)).toBe(1)
      expect(offsets).toEqual([...offsets].sort((a, b) => a - b))
    }
  })

  test('patterns have positive tile sizes and non-empty tiles', () => {
    for (const pattern of Object.values(defaultRenderContext.patterns.telas)) {
      expect(pattern.width).toBeGreaterThan(0)
      expect(pattern.height).toBeGreaterThan(0)
      expect(pattern.tile.length).toBeGreaterThan(0)
    }
  })

  test('required metallic options exist', () => {
    expect(Object.keys(defaultRenderContext.swatches.metalicos)).toEqual(expect.arrayContaining(['dorado', 'plateado', 'rosa']))
  })

  test('only exposes the approved design fonts', () => {
    expect(editorFonts.map(({ id }) => id)).toEqual([
      'writing-christmas', 'thick', 'mama', 'holiday-seasons', 'christmas', 'andryan',
      'emilys-candy', 'normal', 'jolly-scriptble',
    ])
    expect(Object.keys(defaultRenderContext.fonts)).toEqual(editorFonts.map(({ id }) => id))
    for (const family of Object.values(defaultRenderContext.fonts)) expect(family.length).toBeGreaterThan(0)
  })
})

describe('default palettes with the compositor', () => {
  const palettes = toPalettes(defaultRenderContext)
  const template: Template = {
    id: 'demo',
    version: 1,
    viewBox: '0 0 1000 1000',
    layers: [
      { id: 'color-aro', kind: 'color', z: 1, paletteId: 'metalicos' },
      { id: 'color-papel', kind: 'color', z: 2, paletteId: 'papeles' },
      { id: 'pattern-fondo', kind: 'pattern', z: 3, paletteId: 'telas' },
      { id: 'text-nombre', kind: 'text', z: 4, area: { x: 0, y: 0, width: 500, height: 100 }, maxLength: 12, fontIds: Object.keys(defaultRenderContext.fonts), colorPaletteId: 'tipografia' },
    ],
  }
  const assets = { 'color-aro': '<path d="M0 0h1v1z"/>', 'color-papel': '<path d="M0 0h2v2z"/>', 'pattern-fondo': '<path d="M0 0h3v3z"/>' }

  test('template using the default palettes is valid', () => {
    expect(validateTemplate(template, palettes)).toEqual([])
  })

  test('every metallic, paper, pattern and text color renders and validates', () => {
    for (const optionId of Object.keys(defaultRenderContext.swatches.metalicos)) {
      const overrides = { 'color-aro': { kind: 'color' as const, optionId } }
      expect(validateOverrides(template, overrides, palettes)).toEqual([])
      expect(composeSvg(template, assets, overrides, defaultRenderContext)).toContain('<g id="b-color-aro"')
    }
    for (const optionId of Object.keys(defaultRenderContext.patterns.telas)) {
      const overrides = { 'pattern-fondo': { kind: 'pattern' as const, optionId } }
      expect(validateOverrides(template, overrides, palettes)).toEqual([])
      expect(composeSvg(template, assets, overrides, defaultRenderContext)).toContain('<pattern id="b-fill-pattern-fondo"')
    }
    for (const colorId of Object.keys(defaultRenderContext.swatches.tipografia)) {
      const overrides = { 'text-nombre': { kind: 'text' as const, text: 'Luna', fontId: 'thick', colorId } }
      expect(validateOverrides(template, overrides, palettes)).toEqual([])
      expect(composeSvg(template, assets, overrides, defaultRenderContext)).toContain('<text')
    }
  })

  test('metallic text uses a gradient fill', () => {
    const overrides = { 'text-nombre': { kind: 'text' as const, text: 'Luna', fontId: 'thick', colorId: 'dorado' } }
    expect(composeSvg(template, assets, overrides, defaultRenderContext)).toContain('fill="url(#b-grad-text-nombre)"')
  })
})
