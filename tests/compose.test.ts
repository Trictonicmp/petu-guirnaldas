import { describe, expect, test } from 'bun:test'
import { composeSvg, fitTextSize, type LayerAssets } from '../src/domain/render/compose'
import { toPalettes, type RenderContext } from '../src/domain/render/fills'
import { validateOverrides } from '../src/domain/template/overrides'
import type { Overrides, Template } from '../src/domain/template/types'

const area = { x: 100, y: 200, width: 400, height: 100 }

const template: Template = {
  id: 'esfera',
  version: 1,
  viewBox: '0 0 1000 1400',
  layers: [
    { id: 'fixed-base', kind: 'fixed', z: 0 },
    { id: 'color-aro', kind: 'color', z: 1, paletteId: 'metalicos', elevation: 2 },
    { id: 'pattern-fondo', kind: 'pattern', z: 2, paletteId: 'telas' },
    { id: 'mask-principal', kind: 'mask', z: 3 },
    { id: 'photo-principal', kind: 'photo', z: 4, area, maskLayerId: 'mask-principal' },
    { id: 'text-nombre', kind: 'text', z: 5, area, maxLength: 12, fontIds: ['lobster'], colorPaletteId: 'tipografia' },
  ],
}

const assets: LayerAssets = {
  'fixed-base': '<path d="M0 0h10v10z"/>',
  'color-aro': '<path d="M1 1h5v5z"/>',
  'pattern-fondo': '<path d="M2 2h5v5z"/>',
  'mask-principal': '<circle cx="300" cy="250" r="50"/>',
}

const context: RenderContext = {
  swatches: {
    metalicos: {
      dorado: { type: 'solid', color: '#D4AF37' },
      plateado: { type: 'gradient', angle: 90, stops: [{ offset: 0, color: '#eee' }, { offset: 1, color: '#999' }] },
    },
    tipografia: { blanco: { type: 'solid', color: '#fff' } },
  },
  patterns: { telas: { cuadros: { tile: '<rect width="10" height="10"/>', width: 20, height: 20 } } },
  fonts: { lobster: 'Lobster' },
}

const photo = { kind: 'photo' as const, url: 'https://x.dev/a.jpg', transform: { x: 10, y: -5, scale: 1.5, rotation: 15 } }
const ids = (svg: string) => [...svg.matchAll(/ id="([^"]+)"/g)].map((match) => match[1])

describe('composeSvg', () => {
  test('renders layers in z order and skips mask layers', () => {
    const svg = composeSvg(template, assets, {}, context)
    expect(svg.indexOf('id="b-fixed-base"')).toBeLessThan(svg.indexOf('id="b-color-aro"'))
    expect(svg.indexOf('id="b-color-aro"')).toBeLessThan(svg.indexOf('id="b-pattern-fondo"'))
    expect(svg).not.toContain('id="b-mask-principal"')
    expect(svg).toStartWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1400">')
  })

  test('uses the first palette option when there is no override', () => {
    const svg = composeSvg(template, assets, {}, context)
    expect(svg).toContain('fill="#D4AF37"')
    expect(svg).toContain('fill="url(#b-fill-pattern-fondo)"')
  })

  test('applies solid and gradient color overrides', () => {
    const plateado = composeSvg(template, assets, { 'color-aro': { kind: 'color', optionId: 'plateado' } }, context)
    expect(plateado).toContain('<linearGradient id="b-grad-color-aro"')
    expect(plateado).toContain('fill="url(#b-grad-color-aro)"')
    expect(plateado).not.toContain('#D4AF37')
  })

  test('adds a drop shadow filter scaled to the viewBox for elevated layers, once per level', () => {
    const svg = composeSvg(template, assets, {}, context)
    expect(svg).toContain('<feDropShadow dx="0" dy="8" stdDeviation="8"')
    expect(svg.match(/id="b-shadow-2"/g)).toHaveLength(1)
    expect(svg).toContain('filter="url(#b-shadow-2)"')
  })

  test('renders photo clipped by its mask layer with a transform', () => {
    const svg = composeSvg(template, assets, { 'photo-principal': photo }, context)
    expect(svg).toContain('<clipPath id="b-clip-photo-principal"><circle cx="300" cy="250" r="50"/></clipPath>')
    expect(svg).toContain('clip-path="url(#b-clip-photo-principal)"')
    expect(svg).toContain('href="https://x.dev/a.jpg"')
    expect(svg).toContain('translate(310 245) rotate(15) scale(1.5) translate(-300 -250)')
  })

  test('flattened production photos preserve the preview geometry including rotation and rounding', () => {
    const fractional: Template = { ...template, layers: template.layers.map((layer) => layer.kind === 'photo'
      ? { ...layer, area: { x: 100.005, y: 200.005, width: 400, height: 100 } } : layer) }
    for (const rotation of [0, 27.123, -35]) {
      const overrides = { 'photo-principal': { ...photo, aspect: 1.37, transform: { x: 13.456, y: -7.894, scale: 1.234, rotation } } }
      const preview = composeSvg(fractional, assets, overrides, context)
      const production = composeSvg(fractional, assets, overrides, { ...context, flattenPhotoTransforms: true })
      const transform = preview.match(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\) scale\(([-\d.]+)\) translate\(([-\d.]+) ([-\d.]+)\)/)
      const imagePattern = /<image [^>]* x="([-\d.]+)" y="([-\d.]+)" width="([-\d.]+)" height="([-\d.]+)"/
      const sourceImage = preview.match(imagePattern)
      const flatImage = production.match(imagePattern)
      if (!transform || !sourceImage || !flatImage) throw new Error('Photo geometry missing')
      const [tx, ty, angle, scale, dx, dy] = transform.slice(1).map(Number)
      const [sx, sy, sw, sh] = sourceImage.slice(1).map(Number)
      const [fx, fy, fw, fh] = flatImage.slice(1).map(Number)
      const rotatePoint = (x: number, y: number) => {
        const radians = angle * Math.PI / 180
        return [tx + x * Math.cos(radians) - y * Math.sin(radians), ty + x * Math.sin(radians) + y * Math.cos(radians)]
      }
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.35, 0.6]]) {
        const expected = rotatePoint(scale * (sx + u * sw + dx), scale * (sy + v * sh + dy))
        const actual = rotatePoint(fx + u * fw - tx, fy + v * fh - ty)
        expect(actual[0]).toBeCloseTo(expected[0], 5)
        expect(actual[1]).toBeCloseTo(expected[1], 5)
      }
      expect(production).toContain('clip-path="url(#b-clip-photo-principal)"')
      if (angle) expect(production).toContain(`transform="rotate(${angle} ${tx} ${ty})"`)
      else expect(production).not.toContain('transform="rotate(')
    }
  })

  test('clips the photo to its area when there is no mask', () => {
    const noMask: Template = { ...template, layers: template.layers.map((layer) => (layer.kind === 'photo' ? { ...layer, maskLayerId: undefined } : layer)) }
    expect(composeSvg(noMask, assets, { 'photo-principal': photo }, context)).toContain('<clipPath id="b-clip-photo-principal"><rect x="100" y="200" width="400" height="100"/></clipPath>')
  })

  test('renders text centered in its area, with font and color, and escapes content', () => {
    const svg = composeSvg(template, assets, { 'text-nombre': { kind: 'text', text: 'A<b>&"', fontId: 'lobster', colorId: 'blanco' } }, context)
    expect(svg).toContain('x="300" y="250" text-anchor="middle"')
    expect(svg).toContain('font-family="Lobster"')
    expect(svg).toContain('fill="#fff"')
    expect(svg).toContain('>A&lt;b&gt;&amp;&quot;</text>')
    expect(svg).not.toContain('<b>')
  })

  test('fits visible glyph height and centers its actual bounds', () => {
    const measuredTemplate = { ...template, layers: template.layers.map((layer) => layer.kind === 'text' ? { ...layer, fitMode: 'glyph-bounds' as const } : layer) }
    const text = { 'text-nombre': { kind: 'text' as const, text: 'Ana', fontId: 'lobster', colorId: 'blanco' } }
    const measured = { ...context, measureText: () => ({ left: 0.3, right: 0.5, ascent: 0.7, descent: 0.3 }) }
    const svg = composeSvg(measuredTemplate, assets, text, measured)
    expect(svg).toContain('<text x="290" y="270" text-anchor="middle" xml:space="preserve" font-family="Lobster" font-size="100"')

    const wide = { ...measured, measureText: () => ({ left: 3, right: 5, ascent: 0.7, descent: 0.3 }) }
    const wideSvg = composeSvg(measuredTemplate, assets, text, wide)
    expect(wideSvg).toContain('<text x="250" y="260" text-anchor="middle" xml:space="preserve" font-family="Lobster" font-size="50"')
    expect(() => composeSvg(measuredTemplate, assets, text, context)).toThrow('Font measurements required')
  })

  test('fits and centers a name rotated from bottom to top', () => {
    const rotated: Template = { ...template, layers: template.layers.map((layer) => layer.kind === 'text' ? { ...layer, fitMode: 'glyph-bounds', rotation: -90 } : layer) }
    const text = { 'text-nombre': { kind: 'text' as const, text: 'Ana', fontId: 'lobster', colorId: 'blanco' } }
    const short = { ...context, measureText: () => ({ left: 0.1, right: 0.1, ascent: 0.7, descent: 0.3 }) }
    const output = composeSvg(rotated, assets, text, short)
    expect(output).toContain('<text x="0" y="80" transform="translate(300 250) rotate(-90)"')
    expect(output).toContain('font-size="400"')
    const wide = { ...short, measureText: () => ({ left: 3, right: 5, ascent: 0.7, descent: 0.3 }) }
    const longOutput = composeSvg(rotated, assets, text, wide)
    expect(longOutput).toContain('<text x="-12.5" y="2.5" transform="translate(300 250) rotate(-90)"')
    expect(longOutput).toContain('font-size="12.5"')
  })

  test('fits text inside the local dimensions of an inclined guide', () => {
    const rotated: Template = { ...template, layers: template.layers.map((layer) => layer.kind === 'text' ? { ...layer, fitMode: 'glyph-bounds', guideRotation: -60 } : layer) }
    const text = { 'text-nombre': { kind: 'text' as const, text: 'Ana', fontId: 'lobster', colorId: 'blanco' } }
    const measured = { ...context, measureText: () => ({ left: 0.3, right: 0.5, ascent: 0.7, descent: 0.3 }) }
    const output = composeSvg(rotated, assets, text, measured)
    expect(output).toContain('<text x="-10" y="20" transform="translate(300 250) rotate(-60)"')
    expect(output).toContain('font-size="100"')
    const wide = { ...measured, measureText: () => ({ left: 3, right: 5, ascent: 0.7, descent: 0.3 }) }
    expect(composeSvg(rotated, assets, text, wide)).toContain('font-size="50"')
  })

  test('outlines rotated names using the same fitted coordinates as preview', () => {
    const rotated: Template = { ...template, layers: template.layers.map((layer) => layer.kind === 'text' ? { ...layer, fitMode: 'glyph-bounds', guideRotation: -60 } : layer) }
    const text = { 'text-nombre': { kind: 'text' as const, text: 'Ana', fontId: 'lobster', colorId: 'blanco' } }
    const outlined = { ...context, measureText: () => ({ left: 0.3, right: 0.5, ascent: 0.7, descent: 0.3 }),
      outlineText: (value: string, fontId: string, x: number, y: number, size: number) => `<path d="${value}-${fontId}-${x}-${y}-${size}"/>` }
    const svg = composeSvg(rotated, assets, text, outlined)
    expect(svg).toContain('<g transform="translate(300 250) rotate(-60)" fill="#fff"><path d="Ana-lobster--10-20-100"/></g>')
    expect(svg).not.toContain('<text')
  })

  test('outlines each printed line and keeps its clip area', () => {
    const printed: Template = { ...template, unitsPerMm: 10, layers: template.layers.map((layer) => layer.kind === 'text'
      ? { ...layer, printed: { maxWords: 30, sizesPt: [10], defaultSizePt: 10 } } : layer) }
    const text = { 'text-nombre': { kind: 'text' as const, text: 'Ana\nLuis', fontId: 'lobster', colorId: 'blanco' } }
    const outlined = { ...context, measureText: () => ({ left: 0.2, right: 0.2, ascent: 0.7, descent: 0.2 }),
      outlineText: (value: string) => value ? `<path d="${value}"/>` : '' }
    const svg = composeSvg(printed, assets, text, outlined)
    expect(svg).toContain('clip-path="url(#b-text-clip-text-nombre)"')
    expect(svg).toContain('<path d="Ana"/><path d="Luis"/>')
    expect(svg).not.toContain('<text ')
  })

  test('omits text and photo layers without overrides or with blank text', () => {
    const svg = composeSvg(template, assets, { 'text-nombre': { kind: 'text', text: '  ', fontId: 'lobster', colorId: 'blanco' } }, context)
    expect(svg).not.toContain('<text')
    expect(svg).not.toContain('<image')
  })

  test('scopes every id so several banderines can coexist in one document', () => {
    const overrides: Overrides = { 'color-aro': { kind: 'color', optionId: 'plateado' }, 'photo-principal': photo }
    const first = ids(composeSvg(template, assets, overrides, context, 'one'))
    const second = ids(composeSvg(template, assets, overrides, context, 'two'))
    expect(new Set(first).size).toBe(first.length)
    expect(first.filter((id) => second.includes(id))).toEqual([])
  })

  test('is deterministic', () => {
    const overrides: Overrides = { 'color-aro': { kind: 'color', optionId: 'dorado' } }
    expect(composeSvg(template, assets, overrides, context)).toBe(composeSvg(template, assets, overrides, context))
  })

  test('throws a clear error when a layer asset is missing', () => {
    expect(() => composeSvg(template, { ...assets, 'fixed-base': undefined as never }, {}, context)).toThrow('Missing asset for layer "fixed-base"')
  })

  test('palettes derived from the context validate overrides', () => {
    const palettes = toPalettes(context)
    expect(validateOverrides(template, { 'color-aro': { kind: 'color', optionId: 'dorado' }, 'pattern-fondo': { kind: 'pattern', optionId: 'cuadros' } }, palettes)).toEqual([])
    expect(validateOverrides(template, { 'color-aro': { kind: 'color', optionId: 'rosa' } }, palettes)).toHaveLength(1)
  })
})

describe('fitTextSize', () => {
  test('is limited by area height for short text', () => {
    expect(fitTextSize('Al', area)).toBe(100)
  })

  test('shrinks to fit the width for long text', () => {
    expect(fitTextSize('MS. SMITH FAMILY', area)).toBeLessThan(100)
    expect(fitTextSize('MS. SMITH FAMILY', area) * 16 * 0.55).toBeLessThanOrEqual(area.width + 0.5)
  })
})
