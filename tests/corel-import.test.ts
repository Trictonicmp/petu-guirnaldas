import { describe, expect, test } from 'bun:test'
import { importCorelSvg, requiredPixels, type CorelTemplateSpec } from '../src/domain/content/corel'
import { composeSvg } from '../src/domain/render/compose'
import { toPalettes } from '../src/domain/render/fills'
import { defaultRenderContext, metalicos } from '../src/domain/render/palettes'
import { validateOverrides } from '../src/domain/template/overrides'
import { validateTemplate } from '../src/domain/template/manifest'
import type { Overrides } from '../src/domain/template/types'

const svg = await Bun.file(new URL('../src/public/assets/christmas/esferas navidad petu.svg', import.meta.url)).text()
const palettes = toPalettes(defaultRenderContext)

const area = { x: 266.05, y: 484.17, width: 750.28, height: 750.28 }

const spec: CorelTemplateSpec = {
  id: 'navidad-esfera',
  version: 1,
  layers: [
    { sourceId: 'base', layer: { id: 'fixed-base', kind: 'fixed', z: 0 } },
    { sourceId: 'verde-6177', layer: { id: 'color-verde', kind: 'color', z: 1, paletteId: 'papeles' } },
    { sourceId: 'foto', layer: { id: 'mask-foto', kind: 'mask', z: 2 } },
    { sourceId: 'foto', layer: { id: 'photo-foto', kind: 'photo', z: 3, area, maskLayerId: 'mask-foto' } },
    { sourceId: 'Rojo-metalico', layer: { id: 'color-mono', kind: 'color', z: 4, paletteId: 'metalicos', elevation: 1 } },
  ],
}

const imported = importCorelSvg(svg, spec)

describe('importCorelSvg (esfera de navidad)', () => {
  test('maps the four Corel groups without issues', () => {
    expect(imported.issues).toEqual([])
    expect(imported.template.viewBox).toBe('0 0 1282.38 1744.48')
    expect(imported.size).toEqual({ widthMm: 84.7531, heightMm: 115.294 })
  })

  test('produces a valid template and strips Corel artifacts', () => {
    expect(validateTemplate(imported.template, palettes)).toEqual([])
    const markup = Object.values(imported.assets).join('')
    expect(markup).not.toMatch(/class=|id=|metadata|url\(#/)
    expect(imported.assets['fixed-base']).toContain('fill="#E6E7E8"')
    expect(imported.assets['color-verde']).not.toContain('fill=')
    expect(imported.assets['color-mono']).not.toContain('fill=')
  })

  test('composes with editable colors and a circular photo mask', () => {
    const overrides: Overrides = {
      'color-verde': { kind: 'color', optionId: 'verde-pino' },
      'color-mono': { kind: 'color', optionId: 'rojo-metalico' },
      'photo-foto': { kind: 'photo', url: 'https://x.dev/a.jpg', transform: { x: 0, y: 0, scale: 1, rotation: 0 } },
    }
    expect(validateOverrides(imported.template, overrides, palettes)).toEqual([])
    const output = composeSvg(imported.template, imported.assets, overrides, defaultRenderContext)
    expect(output).toContain('<clipPath')
    expect(output).toContain('fill="#2F6B4A"')
    expect(output).toContain('linearGradient')
    expect(output.indexOf('b-color-verde')).toBeLessThan(output.indexOf('b-color-mono'))
  })

  test('the provisional rojo-metalico palette matches the gradient in the file', () => {
    const source = [...svg.matchAll(/stop-color:(#[0-9A-F]{6})/gi)].map((match) => match[1].toUpperCase())
    const palette = metalicos['rojo-metalico']
    expect(palette.type).toBe('gradient')
    if (palette.type === 'gradient') expect(palette.stops.map((stop) => stop.color.toUpperCase())).toEqual(source)
  })

  test('reports missing, unmapped and unsupported content', () => {
    const missing = importCorelSvg(svg, { ...spec, layers: [{ sourceId: 'nope', layer: { id: 'fixed-x', kind: 'fixed', z: 0 } }] })
    expect(missing.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining(['missing-group', 'unmapped-group']))
    const gradientFixed = importCorelSvg(svg, { ...spec, layers: [{ sourceId: 'Rojo-metalico', layer: { id: 'fixed-mono', kind: 'fixed', z: 0 } }] })
    expect(gradientFixed.issues.map((issue) => issue.code)).toContain('fixed-gradient')
  })

  test('the photo circle needs about 590 px to print at 300 ppi', () => {
    const [, , width] = imported.template.viewBox.split(' ').map(Number)
    expect(requiredPixels(area.width, width, imported.size.widthMm)).toBe(586)
  })
})
