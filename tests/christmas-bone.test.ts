import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { importChristmasBone } from '../src/domain/content/christmasBone'
import { availableChristmasDesigns, defaultOverrides } from '../src/domain/content/designs'
import { composeSvg } from '../src/domain/render/compose'
import { toPalettes } from '../src/domain/render/fills'
import { defaultRenderContext } from '../src/domain/render/palettes'
import { validateTemplate } from '../src/domain/template/manifest'
import { validateOverrides } from '../src/domain/template/overrides'

const svg = readFileSync('src/public/assets/christmas/marco-huesito-foto.svg', 'utf8')
const imported = importChristmasBone(svg)
const design = availableChristmasDesigns[0]
const palettes = toPalettes(defaultRenderContext)

test('importa las guías y el ojillo del SVG real', () => {
  expect(imported.issues).toEqual([])
  expect(validateTemplate(imported.template, palettes)).toEqual([])
  expect(imported.template.layers.find((layer) => layer.kind === 'photo')).toMatchObject({
    area: { x: 268.27, y: 184.68, width: 516.47, height: 803.05 },
  })
  expect(imported.assets['fixed-ojillo']).toContain('href="data:image/png;base64,')
})

test('opciones independientes y predeterminadas se validan y renderizan', () => {
  const overrides = defaultOverrides(design)
  expect(validateOverrides(imported.template, overrides, palettes)).toEqual([])
  expect(overrides['pattern-fondo']).toEqual({ kind: 'pattern', optionId: 'rojo-navidad' })
  expect(overrides['color-marco']).toEqual({ kind: 'color', optionId: 'dorado' })
  expect(overrides['color-hueso']).toEqual({ kind: 'color', optionId: 'blanco-natural' })
  expect(overrides['text-nombre']).toMatchObject({ fontId: 'guirnaldas', colorId: 'rojo-navidad' })

  const changed = {
    ...overrides,
    'pattern-fondo': { kind: 'pattern' as const, optionId: 'verde-pino' },
    'color-marco': { kind: 'color' as const, optionId: 'rojo-metalico' },
    'color-hueso': { kind: 'color' as const, optionId: 'blanco-glitter' },
    'text-nombre': { kind: 'text' as const, text: 'Luna', fontId: 'guirnaldas', colorId: 'verde-pino' },
    'photo-foto': { kind: 'photo' as const, url: 'https://example.com/foto.png', transform: { x: 0, y: 0, scale: 1, rotation: 0 } },
  }
  expect(validateOverrides(imported.template, changed, palettes)).toEqual([])
  const output = composeSvg(imported.template, imported.assets, changed, {
    ...defaultRenderContext,
    measureText: () => ({ left: 1, right: 1, ascent: 0.7, descent: 0.3 }),
  })
  expect(output).toContain('#2B5033')
  expect(output).toContain('id="b-grad-color-marco"')
  expect(output).toContain('id="b-grad-color-hueso"')
  expect(output).toContain('>Luna</text>')
  expect(output).toContain('<clipPath id="b-clip-photo-foto"><rect x="268.27" y="184.68" width="516.47" height="803.05"/>')
  expect(output).toContain('id="b-fixed-ojillo"')
})

test('rechaza imágenes incrustadas no admitidas', () => {
  const invalid = svg.replace('data:image/png;base64,', 'https://example.com/')
  expect(importChristmasBone(invalid).issues.some((issue) => issue.code === 'unsupported-image')).toBe(true)
})

test('permite los siete colores estandarizados del patrón mascota', () => {
  for (const optionId of ['rosa-pastel', 'rosa', 'verde-pastel', 'verde-heno', 'rojo-navidad', 'verde-musgo', 'verde-pino']) {
    expect(validateOverrides(imported.template, { ...defaultOverrides(design), 'pattern-fondo': { kind: 'pattern', optionId } }, palettes)).toEqual([])
  }
})
