import type { Rect, Template, TextLayer } from '../template/types'
import type { RenderContext } from './fills'

export type TextOrientation = 'horizontal' | 'up' | 'down'

/** Bounds measured relative to a centered text anchor and alphabetic baseline. */
export type TextBounds = { left: number; right: number; ascent: number; descent: number }
export type MeasureText = (text: string, size: number) => TextBounds

export type TextLayout = {
  fontSize: number
  rotation: number
  centerX: number
  centerY: number
  lines: { text: string; y: number }[]
  fits: boolean
}

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/u).length : 0
}

export function layoutPrintedLayer(
  template: Template,
  layer: TextLayer,
  text: string,
  fontId: string,
  sizePt: number,
  measure: NonNullable<RenderContext['measureText']>,
): TextLayout {
  if (!template.unitsPerMm) throw new Error('Printed text needs a physical scale')
  return layoutPrintedText(text, layer.area, sizePt, template.unitsPerMm, 'horizontal', (value, size) => {
    const metric = measure(value, fontId)
    return { left: metric.left * size, right: metric.right * size, ascent: metric.ascent * size, descent: metric.descent * size }
  })
}

export function layoutPrintedText(
  text: string,
  area: Rect,
  sizePt: number,
  unitsPerMm: number,
  orientation: TextOrientation,
  measure: MeasureText,
): TextLayout {
  if (![area.x, area.y, area.width, area.height, sizePt, unitsPerMm].every(Number.isFinite) ||
      area.width <= 0 || area.height <= 0 || sizePt <= 0 || unitsPerMm <= 0) {
    throw new Error('Invalid printed text area or size')
  }

  const fontSize = sizePt * 25.4 / 72 * unitsPerMm
  const vertical = orientation !== 'horizontal'
  const width = vertical ? area.height : area.width
  const height = vertical ? area.width : area.height
  const rotation = orientation === 'up' ? -90 : orientation === 'down' ? 90 : 0
  const centerX = area.x + area.width / 2
  const centerY = area.y + area.height / 2
  const paragraphs = text.replace(/\r\n?/g, '\n').split('\n')
  const texts: string[] = []

  const bounds = (value: string): TextBounds => {
    const result = measure(value, fontSize)
    if (![result.left, result.right, result.ascent, result.descent].every(Number.isFinite)) {
      throw new Error('Invalid font measurements')
    }
    return result
  }
  const lineWidth = (value: string) => {
    const metric = bounds(value)
    return 2 * Math.max(metric.left, metric.right)
  }

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/u).filter(Boolean)
    if (!words.length) {
      texts.push('')
      continue
    }
    let line = words[0]
    for (const word of words.slice(1)) {
      const next = `${line} ${word}`
      if (lineWidth(next) <= width) line = next
      else {
        texts.push(line)
        line = word
      }
    }
    texts.push(line)
  }

  if (!text.trim()) return { fontSize, rotation, centerX, centerY, lines: [], fits: true }
  const spacing = fontSize * 1.2
  const measured = texts.map((line) => bounds(line))
  const top = Math.min(...measured.map((metric, index) => index * spacing - metric.ascent))
  const bottom = Math.max(...measured.map((metric, index) => index * spacing + metric.descent))
  const offset = -(top + bottom) / 2
  return {
    fontSize,
    rotation,
    centerX,
    centerY,
    lines: texts.map((line, index) => ({ text: line, y: index * spacing + offset })),
    fits: bottom - top <= height && texts.every((line) => lineWidth(line) <= width),
  }
}
