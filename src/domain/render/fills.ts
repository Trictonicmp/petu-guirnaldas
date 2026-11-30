export type GradientStop = { offset: number; color: string }

export type FillDef =
  | { type: 'solid'; color: string }
  | { type: 'gradient'; stops: GradientStop[]; angle?: number }

export type PatternDef = { tile: string; width: number; height: number; previewColor?: string; unitsPerMm?: number; fill?: FillDef }

export type RenderContext = {
  swatches: Record<string, Record<string, FillDef>>
  patterns: Record<string, Record<string, PatternDef>>
  fonts: Record<string, string>
  /** Límites visibles en unidades de un em, relativos al centro y a la línea base. */
  measureText?: (text: string, fontId: string) => { left: number; right: number; ascent: number; descent: number }
  outlineText?: (text: string, fontId: string, x: number, y: number, fontSize: number) => string
  flattenPhotoTransforms?: boolean
}

export const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

const round = (value: number) => Math.round(value * 10000) / 10000

export function gradientMarkup(id: string, fill: Extract<FillDef, { type: 'gradient' }>): string {
  const radians = ((fill.angle ?? 0) * Math.PI) / 180
  const cos = Math.cos(radians) / 2
  const sin = Math.sin(radians) / 2
  const stops = fill.stops
    .map((stop) => `<stop offset="${round(stop.offset)}" stop-color="${escapeXml(stop.color)}"/>`)
    .join('')
  return `<linearGradient id="${id}" x1="${round(0.5 - cos)}" y1="${round(0.5 - sin)}" x2="${round(0.5 + cos)}" y2="${round(0.5 + sin)}">${stops}</linearGradient>`
}

export const toPalettes = (context: RenderContext): Record<string, readonly string[]> => {
  const palettes: Record<string, readonly string[]> = {}
  for (const [paletteId, options] of Object.entries(context.swatches)) palettes[paletteId] = Object.keys(options)
  for (const [paletteId, options] of Object.entries(context.patterns)) palettes[paletteId] = Object.keys(options)
  return palettes
}
