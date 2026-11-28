import type { Layer, Overrides, Palettes, PhotoLayer, PhotoTransform, Template, TextLayer, ValidationIssue } from './types'
import { textFitsMinSize } from '../render/compose'
import { isEditableLayer } from './manifest'
import { countWords } from '../render/textLayout'

export const MIN_PHOTO_SCALE = 0.1
export const MAX_PHOTO_SCALE = 10

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

const isHttpsUrl = (value: unknown) => {
  if (typeof value !== 'string') return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export const isValidPhotoTransform = (transform: PhotoTransform | undefined) =>
  !!transform &&
  isFiniteNumber(transform.x) &&
  isFiniteNumber(transform.y) &&
  isFiniteNumber(transform.rotation) &&
  isFiniteNumber(transform.scale) &&
  transform.scale >= MIN_PHOTO_SCALE &&
  transform.scale <= MAX_PHOTO_SCALE

export function needsOptionalCustomization(layer: TextLayer | PhotoLayer | undefined, overrides: Overrides): boolean {
  if (!layer) return false
  const override = overrides[layer.id]
  if (layer.kind === 'text') return override?.kind !== 'text' || !override.text.trim()
  return override?.kind !== 'photo' || !override.url.trim()
}

export function hasChangesFromDefaults(overrides: Overrides, defaults: Overrides): boolean {
  const keys = new Set([...Object.keys(overrides), ...Object.keys(defaults)])
  return [...keys].some((key) => {
    const current = overrides[key]
    const initial = defaults[key]
    if (!current || !initial || current.kind !== initial.kind) return true
    if (current.kind === 'text' && initial.kind === 'text') {
      return current.text !== initial.text || current.fontId !== initial.fontId
        || current.colorId !== initial.colorId || current.sizePt !== initial.sizePt
    }
    if (current.kind === 'photo' && initial.kind === 'photo') {
      return current.url !== initial.url || current.aspect !== initial.aspect || current.sourceWidth !== initial.sourceWidth
        || current.transform.x !== initial.transform.x || current.transform.y !== initial.transform.y
        || current.transform.scale !== initial.transform.scale || current.transform.rotation !== initial.transform.rotation
    }
    if ((current.kind === 'color' || current.kind === 'pattern') && (initial.kind === 'color' || initial.kind === 'pattern')) {
      return current.optionId !== initial.optionId
    }
    return false
  })
}

export function validateOverrides(template: Template, overrides: Overrides, palettes: Palettes): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const layers = new Map<string, Layer>(template.layers.map((layer) => [layer.id, layer]))

  for (const [layerId, override] of Object.entries(overrides)) {
    const add = (code: string, message: string) => issues.push({ path: layerId, code, message })
    const layer = layers.get(layerId)

    if (!layer) {
      add('unknown-layer', `Layer "${layerId}" does not exist in the template`)
      continue
    }
    if (!isEditableLayer(layer)) {
      add('not-editable', `Layer "${layerId}" is not editable`)
      continue
    }
    if (override.kind !== layer.kind) {
      add('kind-mismatch', `Override kind "${override.kind}" does not match layer kind "${layer.kind}"`)
      continue
    }

    if ((layer.kind === 'color' || layer.kind === 'pattern') && (override.kind === 'color' || override.kind === 'pattern')) {
      if (!palettes[layer.paletteId]?.includes(override.optionId) || (layer.optionIds && !layer.optionIds.includes(override.optionId))) add('invalid-option', `"${override.optionId}" is not allowed in palette "${layer.paletteId}"`)
    }

    if (layer.kind === 'text' && override.kind === 'text') {
      if (override.text.length > layer.maxLength) add('text-too-long', `Text exceeds ${layer.maxLength} characters`)
      if (layer.printed) {
        if (countWords(override.text) > layer.printed.maxWords) add('too-many-words', `Text exceeds ${layer.printed.maxWords} words`)
        if (override.sizePt !== undefined && !layer.printed.sizesPt.includes(override.sizePt)) add('invalid-text-size', 'Text size is not allowed')
      } else if (!textFitsMinSize(override.text, layer)) add('text-too-small', `Text does not fit at the minimum font size of ${layer.minFontSize}`)
      if (!layer.fontIds.includes(override.fontId)) add('invalid-font', `Font "${override.fontId}" is not allowed`)
      if (!palettes[layer.colorPaletteId]?.includes(override.colorId) || (layer.colorOptionIds && !layer.colorOptionIds.includes(override.colorId))) add('invalid-option', `"${override.colorId}" is not allowed in palette "${layer.colorPaletteId}"`)
    }

    if (layer.kind === 'photo' && override.kind === 'photo') {
      if (!isHttpsUrl(override.url)) add('invalid-url', 'Photo url must be a valid https URL')
      if (!isValidPhotoTransform(override.transform)) add('invalid-transform', `Photo transform must be finite with scale between ${MIN_PHOTO_SCALE} and ${MAX_PHOTO_SCALE}`)
    }
  }

  return issues
}
