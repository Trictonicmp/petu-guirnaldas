import { expect, test } from 'bun:test'
import { photoCoverSize, photoEffectiveDpi } from '../src/domain/render/photoFrame'

const area = { x: 0, y: 0, width: 100, height: 100 }

test('foto horizontal cubre el área conservando su aspecto', () => {
  expect(photoCoverSize(area, 2)).toEqual({ width: 200, height: 100 })
})

test('foto vertical cubre el área conservando su aspecto', () => {
  expect(photoCoverSize(area, 0.5)).toEqual({ width: 100, height: 200 })
})

test('aspecto inválido usa cuadrado', () => {
  expect(photoCoverSize(area, 0)).toEqual({ width: 100, height: 100 })
})

test('resolución efectiva: 300 px en 25.4 mm son 300 ppp', () => {
  expect(photoEffectiveDpi(300, 25.4, 1, 1)).toBeCloseTo(300)
  expect(photoEffectiveDpi(300, 25.4, 2, 1)).toBeCloseTo(150)
})
