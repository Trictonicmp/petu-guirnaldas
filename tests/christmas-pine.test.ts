import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { importChristmasPine } from '../src/domain/content/christmasPine'
import { textFitsMinSize } from '../src/domain/render/compose'
import type { TextLayer } from '../src/domain/template/types'

const svg = readFileSync('src/public/assets/christmas/pino-navidad-texto.svg', 'utf8')

test('el pino se importa sin incidencias y toma el área del rect guía', () => {
  const result = importChristmasPine(svg)
  expect(result.issues).toEqual([])
  const text = result.template.layers.find((layer): layer is TextLayer => layer.kind === 'text')
  expect(text?.area).toEqual({ x: 219.13, y: 744.99, width: 720.11, height: 257.52 })
  expect(Object.keys(result.assets).sort()).toEqual(['color-estrella', 'color-pino', 'fixed-base', 'fixed-tronco'])
})

test('el tamaño mínimo limita la longitud del texto', () => {
  const text = importChristmasPine(svg).template.layers.find((layer): layer is TextLayer => layer.kind === 'text')!
  expect(textFitsMinSize('Valentina', text)).toBe(true)
  expect(textFitsMinSize('Nombre muy muy largo!!', text)).toBe(false)
})
