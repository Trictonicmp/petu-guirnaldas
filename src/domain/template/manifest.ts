import type { Layer, LayerKind, Palettes, Rect, Template, ValidationIssue } from './types'

const LAYER_KINDS: readonly LayerKind[] = ['fixed', 'color', 'pattern', 'text', 'photo', 'mask']
const LAYER_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)+$/
const VIEWBOX_PATTERN = /^\s*-?\d+(\.\d+)?(\s+-?\d+(\.\d+)?){3}\s*$/

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

const isValidRect = (area: Rect | undefined) =>
  !!area && isFiniteNumber(area.x) && isFiniteNumber(area.y) && isFiniteNumber(area.width) && isFiniteNumber(area.height) && area.width > 0 && area.height > 0

export const getLayerIdKind = (id: string) => id.split('-')[0]

export const isEditableLayer = (layer: Layer) =>
  layer.kind === 'color' || layer.kind === 'pattern' || layer.kind === 'text' || layer.kind === 'photo'

export function validateTemplate(template: Template, palettes: Palettes): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const add = (path: string, code: string, message: string) => issues.push({ path, code, message })

  if (!template.id) add('id', 'missing-id', 'Template id is required')
  if (!Number.isInteger(template.version) || template.version < 1) add('version', 'invalid-version', 'Version must be an integer >= 1')
  if (!VIEWBOX_PATTERN.test(template.viewBox ?? '')) add('viewBox', 'invalid-viewbox', 'viewBox must be "minX minY width height"')
  if (!template.layers?.length) add('layers', 'no-layers', 'Template needs at least one layer')

  const ids = new Set<string>()
  const zs = new Set<number>()
  const masks = new Set((template.layers ?? []).filter((layer) => layer.kind === 'mask').map((layer) => layer.id))

  for (const [index, layer] of (template.layers ?? []).entries()) {
    const path = `layers[${index}]`

    if (!LAYER_KINDS.includes(layer.kind)) {
      add(path, 'unknown-kind', `Unknown layer kind "${layer.kind}"`)
      continue
    }
    if (!LAYER_ID_PATTERN.test(layer.id)) add(path, 'invalid-id', `Layer id "${layer.id}" must look like "<kind>-<name>" (lowercase, digits, hyphens)`)
    else if (getLayerIdKind(layer.id) !== layer.kind) add(path, 'kind-mismatch', `Layer id "${layer.id}" must start with "${layer.kind}-"`)
    if (ids.has(layer.id)) add(path, 'duplicate-id', `Duplicate layer id "${layer.id}"`)
    ids.add(layer.id)
    if (!isFiniteNumber(layer.z)) add(path, 'invalid-z', 'z must be a finite number')
    else if (zs.has(layer.z)) add(path, 'duplicate-z', `Duplicate z order ${layer.z}`)
    else zs.add(layer.z)

    if (layer.kind === 'color' || layer.kind === 'pattern') {
      if (!palettes[layer.paletteId]) add(path, 'unknown-palette', `Unknown palette "${layer.paletteId}"`)
      else if (layer.optionIds && (!layer.optionIds.length || layer.optionIds.some((id) => !palettes[layer.paletteId].includes(id)))) add(path, 'invalid-options', `Invalid options for palette "${layer.paletteId}"`)
    }
    if (layer.kind === 'text') {
      if (!isValidRect(layer.area)) add(path, 'invalid-area', 'Text layer needs a valid area')
      if (!Number.isInteger(layer.maxLength) || layer.maxLength < 1) add(path, 'invalid-max-length', 'maxLength must be an integer >= 1')
      if (!layer.fontIds?.length) add(path, 'no-fonts', 'Text layer needs at least one font')
      if (layer.rotation !== undefined && ((layer.rotation !== -90 && layer.rotation !== 90) || layer.fitMode !== 'glyph-bounds' || !!layer.printed)) {
        add(path, 'invalid-text-rotation', 'Text rotation requires glyph-bounds and must be -90 or 90 degrees')
      }
      if (layer.guideRotation !== undefined && (!isFiniteNumber(layer.guideRotation) || layer.rotation !== undefined || layer.fitMode !== 'glyph-bounds' || !!layer.printed)) {
        add(path, 'invalid-text-rotation', 'Guide rotation requires glyph-bounds without another rotation')
      }
      if (layer.printed && (!Number.isInteger(layer.printed.maxWords) || layer.printed.maxWords < 1 ||
          !layer.printed.sizesPt.length || layer.printed.sizesPt.some((size) => !isFiniteNumber(size) || size <= 0) ||
          !layer.printed.sizesPt.includes(layer.printed.defaultSizePt) || !isFiniteNumber(template.unitsPerMm) || template.unitsPerMm <= 0)) {
        add(path, 'invalid-printed-text', 'Printed text needs valid word limit, sizes and physical scale')
      }
      if (layer.minFontSize !== undefined && !(layer.minFontSize > 0 && layer.minFontSize <= layer.area.height)) add(path, 'invalid-min-font-size', 'minFontSize must be > 0 and not exceed the area height')
      if (!palettes[layer.colorPaletteId]) add(path, 'unknown-palette', `Unknown palette "${layer.colorPaletteId}"`)
      else if (layer.colorOptionIds && (!layer.colorOptionIds.length || layer.colorOptionIds.some((id) => !palettes[layer.colorPaletteId].includes(id)))) add(path, 'invalid-options', `Invalid options for palette "${layer.colorPaletteId}"`)
    }
    if (layer.kind === 'photo') {
      if (!isValidRect(layer.area)) add(path, 'invalid-area', 'Photo layer needs a valid area')
      if (layer.maskLayerId && !masks.has(layer.maskLayerId)) add(path, 'unknown-mask', `Mask layer "${layer.maskLayerId}" not found`)
    }
  }

  return issues
}
