import { MAX_LAYERED_BANDERINES } from '../garland/layered'
import { validateOverrides } from '../template/overrides'
import type { ConfiguredBanderin, LayerOverride, Overrides, Palettes, Template } from '../template/types'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const hasOnly = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).every((key) => keys.includes(key))
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

function parseOverride(value: unknown, photos: ReadonlyMap<string, string>): LayerOverride {
  if (!isRecord(value)) throw new Error('Personalización inválida.')
  if ((value.kind === 'color' || value.kind === 'pattern') &&
      hasOnly(value, ['kind', 'optionId']) && typeof value.optionId === 'string') {
    return { kind: value.kind, optionId: value.optionId }
  }
  if (value.kind === 'text' && hasOnly(value, ['kind', 'text', 'fontId', 'colorId', 'sizePt']) &&
      typeof value.text === 'string' && typeof value.fontId === 'string' &&
      typeof value.colorId === 'string' && (value.sizePt === undefined || finite(value.sizePt))) {
    return { kind: 'text', text: value.text, fontId: value.fontId, colorId: value.colorId,
      ...(value.sizePt === undefined ? {} : { sizePt: value.sizePt }) }
  }
  if (value.kind === 'photo' && hasOnly(value, ['kind', 'photoId', 'transform', 'aspect', 'sourceWidth']) &&
      typeof value.photoId === 'string' && uuid.test(value.photoId) &&
      isRecord(value.transform) && hasOnly(value.transform, ['x', 'y', 'scale', 'rotation']) &&
      finite(value.transform.x) && finite(value.transform.y) &&
      finite(value.transform.scale) && finite(value.transform.rotation) &&
      (value.aspect === undefined || (finite(value.aspect) && value.aspect > 0)) &&
      (value.sourceWidth === undefined || (finite(value.sourceWidth) && value.sourceWidth > 0))) {
    const url = photos.get(value.photoId)
    if (!url || !url.startsWith('https://')) throw new Error('La foto no pertenece a este envío.')
    return {
      kind: 'photo', url,
      transform: { x: value.transform.x, y: value.transform.y, scale: value.transform.scale, rotation: value.transform.rotation },
      ...(value.aspect === undefined ? {} : { aspect: value.aspect }),
      ...(value.sourceWidth === undefined ? {} : { sourceWidth: value.sourceWidth }),
    }
  }
  throw new Error('Personalización inválida.')
}

/**
 * `photos` contiene exclusivamente fotos confirmadas para la sesión, resueltas
 * por el servidor; nunca debe construirse a partir de URLs del cliente.
 */
export function validateSubmittedOrder(
  input: unknown,
  templates: ReadonlyMap<string, Template>,
  palettes: Palettes,
  photos: ReadonlyMap<string, string>,
): ConfiguredBanderin[] {
  if (!Array.isArray(input) || input.length !== MAX_LAYERED_BANDERINES) {
    throw new Error('El pedido debe tener 10 posiciones configuradas.')
  }
  const ids = new Set<string>()
  return input.map((item: unknown) => {
    if (!isRecord(item) || !hasOnly(item, ['id', 'templateId', 'version', 'overrides']) ||
        typeof item.id !== 'string' || !uuid.test(item.id) || ids.has(item.id.toLowerCase()) ||
        typeof item.templateId !== 'string' || !Number.isInteger(item.version) ||
        !isRecord(item.overrides)) throw new Error('Posición inválida.')
    ids.add(item.id.toLowerCase())
    const template = templates.get(item.templateId)
    if (!template || template.id !== item.templateId || template.version !== item.version) {
      throw new Error('La versión del diseño no está disponible.')
    }
    const overrides: Overrides = Object.fromEntries(
      Object.entries(item.overrides).map(([key, value]) => [key, parseOverride(value, photos)]),
    )
    const issues = validateOverrides(template, overrides, palettes)
    if (issues.length) throw new Error(`Personalización inválida: ${issues[0].message}`)
    return { id: item.id, templateId: template.id, version: template.version, overrides }
  })
}
