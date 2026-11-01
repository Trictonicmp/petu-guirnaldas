export type Rect = { x: number; y: number; width: number; height: number }

export type LayerKind = 'fixed' | 'color' | 'pattern' | 'text' | 'photo' | 'mask'

type LayerBase = {
  id: string
  z: number
  elevation?: 0 | 1 | 2 | 3
}

export type FixedLayer = LayerBase & { kind: 'fixed' }
export type MaskLayer = LayerBase & { kind: 'mask' }
export type ColorLayer = LayerBase & { kind: 'color'; paletteId: string }
export type PatternLayer = LayerBase & { kind: 'pattern'; paletteId: string }
export type TextLayer = LayerBase & {
  kind: 'text'
  area: Rect
  maxLength: number
  fontIds: string[]
  colorPaletteId: string
}
export type PhotoLayer = LayerBase & { kind: 'photo'; area: Rect; maskLayerId?: string }

export type Layer = FixedLayer | MaskLayer | ColorLayer | PatternLayer | TextLayer | PhotoLayer

export type EditableLayerKind = 'color' | 'pattern' | 'text' | 'photo'

// Opción comercial que el cliente ve; agrupa capas sin duplicar su configuración (paleta, área, máscara).
export type TemplateCapability = {
  id: string
  kind: EditableLayerKind
  label: string
  layerIds: string[]
  required?: boolean
}

export type Template = {
  id: string
  version: number
  viewBox: string
  layers: Layer[]
  season?: string
  capabilities?: TemplateCapability[]
}

export type PhotoTransform = { x: number; y: number; scale: number; rotation: number }

export type LayerOverride =
  | { kind: 'color'; optionId: string }
  | { kind: 'pattern'; optionId: string }
  | { kind: 'text'; text: string; fontId: string; colorId: string }
  | { kind: 'photo'; url: string; transform: PhotoTransform }

export type Overrides = Record<string, LayerOverride>

export type ConfiguredBanderin = {
  id: string
  templateId: string
  version: number
  overrides: Overrides
}

export type Palettes = Record<string, readonly string[]>

export type ValidationIssue = { path: string; code: string; message: string }
