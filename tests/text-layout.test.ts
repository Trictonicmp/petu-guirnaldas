import { describe, expect, test } from 'bun:test'
import { countWords, layoutPrintedText, type MeasureText } from '../src/domain/render/textLayout'

const measure: MeasureText = (text, size) => ({
  left: text.length * size / 4,
  right: text.length * size / 4,
  ascent: text ? size * 0.8 : 0,
  descent: text ? size * 0.2 : 0,
})
const area = { x: 10, y: 20, width: 100, height: 40 }

describe('printed text layout', () => {
  test('counts words independently of whitespace and punctuation', () => {
    expect(countWords('  Hola,  mundo\n con cariño  ')).toBe(4)
    expect(countWords(' \n ')).toBe(0)
    expect(countWords(Array(30).fill('hola').join(' '))).toBe(30)
  })

  test('converts points to viewBox units and wraps and centers lines', () => {
    const result = layoutPrintedText('uno dos tres cuatro', area, 10, 72 / 25.4, 'horizontal', measure)
    expect(result.fontSize).toBeCloseTo(10)
    expect(result.centerX).toBe(60)
    expect(result.centerY).toBe(40)
    expect(result.lines.map((line) => line.text)).toEqual(['uno dos tres cuatro'])
    expect(result.fits).toBe(true)
    const wrapped = layoutPrintedText('uno dos tres cuatro cinco seis', area, 10, 72 / 25.4, 'horizontal', measure)
    expect(wrapped.lines.map((line) => line.text)).toEqual(['uno dos tres cuatro', 'cinco seis'])
    expect(wrapped.lines[1].y - wrapped.lines[0].y).toBeCloseTo(12)
    expect(wrapped.fits).toBe(true)
  })

  test('honors explicit line breaks and reports long words and excess height', () => {
    const split = layoutPrintedText('uno\ndos', area, 10, 72 / 25.4, 'horizontal', measure)
    expect(split.lines.map((line) => line.text)).toEqual(['uno', 'dos'])
    expect(layoutPrintedText('x'.repeat(21), area, 10, 72 / 25.4, 'horizontal', measure).fits).toBe(false)
    expect(layoutPrintedText('uno\ndos\ntres\ncuatro', area, 10, 72 / 25.4, 'horizontal', measure).fits).toBe(false)
  })

  test('rotated text fits against the swapped dimensions', () => {
    const horizontal = layoutPrintedText('1234567890', area, 10, 72 / 25.4, 'horizontal', measure)
    const up = layoutPrintedText('1234567890', area, 10, 72 / 25.4, 'up', measure)
    const down = layoutPrintedText('1234567890', area, 10, 72 / 25.4, 'down', measure)
    expect(horizontal.fits).toBe(true)
    expect(up.fits).toBe(false)
    expect(up.rotation).toBe(-90)
    expect(down.rotation).toBe(90)
  })

  test('rejects invalid dimensions and measurements', () => {
    expect(() => layoutPrintedText('a', { ...area, width: 0 }, 10, 1, 'horizontal', measure)).toThrow()
    expect(() => layoutPrintedText('a', area, 10, 1, 'horizontal', () => ({ left: NaN, right: 0, ascent: 0, descent: 0 }))).toThrow()
  })
})
