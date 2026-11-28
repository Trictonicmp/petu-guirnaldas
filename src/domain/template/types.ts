export type Rect = { x: number; y: number; width: number; height: number }

export type LayerKind = 'fixed' | 'color' | 'pattern' | 'text' | 'photo' | 'mask'

type LayerBase = {
  id: string
  z: number
  elevation?: 0 | 1 | 2 | 3
}

export type FixedLayer = LayerBase & { kind: 'fixed' }
export type MaskLayer = LayerBase & { kind: 'mask' }
export type ColorLayer = LayerBase & { kind: 'color'; paletteId: string; optionIds?: string[] }
export type PatternLayer = LayerBase & { kind: 'pattern'; paletteId: string; optionIds?: string[] }
export type TextLayer = LayerBase & {
  kind: 'text'
  area: Rect
  maxLength: number
  fontIds: string[]
  colorPaletteId: string
  colorOptionIds?: string[]
  fitMode?: 'glyph-bounds'
  rotation?: -90 | 90
  /** Ángulo de un área guía con dimensiones expresadas en sus propios ejes. */
  guideRotation?: number
  printed?: { maxWords: number; sizesPt: number[]; defaultSizePt: number }
  /** Tamaño mínimo de fuente, en unidades del viewBox: si el texto no cabe con ese tamaño, es demasiado largo. */
  minFontSize?: number
}
export type PhotoLayer = LayerBase & { kind: 'photo'; area: Rect; maskLayerId?: string }

export type Layer = FixedLayer | MaskLayer | ColorLayer | PatternLayer | TextLayer | PhotoLayer

export type Template = {
  id: string
  version: number
  viewBox: string
  layers: Layer[]
  unitsPerMm?: number
}

export type PhotoTransform = { x: number; y: number; scale: number; rotation: number }

export type LayerOverride =
  | { kind: 'color'; optionId: string }
  | { kind: 'pattern'; optionId: string }
  | { kind: 'text'; text: string; fontId: string; colorId: string; sizePt?: number }
  | { kind: 'photo'; url: string; transform: PhotoTransform; aspect?: number; sourceWidth?: number; photoId?: string }

export type Overrides = Record<string, LayerOverride>

export type ConfiguredBanderin = {
  id: string
  templateId: string
  version: number
  overrides: Overrides
}

export type Palettes = Record<string, readonly string[]>

export type ValidationIssue = { path: string; code: string; message: string }
