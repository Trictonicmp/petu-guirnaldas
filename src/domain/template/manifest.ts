import type { Layer, LayerKind, Overrides, Palettes, Rect, Template, TemplateCapability, ValidationIssue } from './types'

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
    }
    if (layer.kind === 'text') {
      if (!isValidRect(layer.area)) add(path, 'invalid-area', 'Text layer needs a valid area')
      if (!Number.isInteger(layer.maxLength) || layer.maxLength < 1) add(path, 'invalid-max-length', 'maxLength must be an integer >= 1')
      if (!layer.fontIds?.length) add(path, 'no-fonts', 'Text layer needs at least one font')
      if (!palettes[layer.colorPaletteId]) add(path, 'unknown-palette', `Unknown palette "${layer.colorPaletteId}"`)
    }
    if (layer.kind === 'photo') {
      if (!isValidRect(layer.area)) add(path, 'invalid-area', 'Photo layer needs a valid area')
      if (layer.maskLayerId && !masks.has(layer.maskLayerId)) add(path, 'unknown-mask', `Mask layer "${layer.maskLayerId}" not found`)
    }
  }

  issues.push(...validateCapabilities(template))

  return issues
}

function validateCapabilities(template: Template): ValidationIssue[] {
  const capabilities = template.capabilities
  if (!capabilities) return []

  const issues: ValidationIssue[] = []
  const add = (path: string, code: string, message: string) => issues.push({ path, code, message })
  const layers = new Map((template.layers ?? []).map((layer) => [layer.id, layer]))
  const capabilityIds = new Set<string>()
  const covered = new Set<string>()

  for (const [index, capability] of capabilities.entries()) {
    const path = `capabilities[${index}]`

    if (!capability.id) add(path, 'missing-capability-id', 'Capability id is required')
    else if (capabilityIds.has(capability.id)) add(path, 'duplicate-capability', `Duplicate capability "${capability.id}"`)
    capabilityIds.add(capability.id)
    if (!capability.label?.trim()) add(path, 'missing-label', 'Capability label is required')
    if (!capability.layerIds?.length) {
      add(path, 'no-layers', 'Capability needs at least one layer')
      continue
    }
    if ((capability.kind === 'text' || capability.kind === 'photo') && capability.layerIds.length !== 1) {
      add(path, 'single-layer-only', `A ${capability.kind} capability controls exactly one layer`)
    }

    for (const layerId of capability.layerIds) {
      const layer = layers.get(layerId)
      if (!layer) add(path, 'unknown-layer', `Layer "${layerId}" not found`)
      else if (layer.kind !== capability.kind) add(path, 'capability-kind-mismatch', `Layer "${layerId}" is "${layer.kind}", capability is "${capability.kind}"`)
      if (covered.has(layerId)) add(path, 'layer-in-two-capabilities', `Layer "${layerId}" belongs to more than one capability`)
      covered.add(layerId)
    }
  }

  for (const layer of template.layers ?? []) {
    if (isEditableLayer(layer) && !covered.has(layer.id)) add('capabilities', 'uncovered-layer', `Editable layer "${layer.id}" has no capability`)
  }

  return issues
}

// Capacidades obligatorias que aún no tienen valor: la capa de foto/texto sin override, o color sin elegir.
export function getMissingCapabilities(template: Template, overrides: Overrides): TemplateCapability[] {
  return (template.capabilities ?? []).filter(
    (capability) => capability.required && capability.layerIds.some((layerId) => !overrides[layerId]),
  )
}
