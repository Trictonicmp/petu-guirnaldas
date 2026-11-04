import type { LayerAssets } from '../render/compose'
import type { Layer, Rect, Template, ValidationIssue } from '../template/types'

export type CorelLayerSpec = {
  sourceId: string
  layer: Layer
  /** El área de una capa de texto/foto se toma del rectángulo que envuelve al grupo guía. */
  areaFromSource?: boolean
  /** Si el grupo no existe, la capa se omite sin error. */
  optional?: boolean
}
export type CorelTemplateSpec = {
  id: string
  version: number
  layers: CorelLayerSpec[]
  /** Grupos del SVG que se ignoran a propósito (p. ej. texto de ejemplo del diseñador). */
  ignoreSources?: string[]
}
export type CorelImport = {
  template: Template
  assets: LayerAssets
  size: { widthMm: number; heightMm: number }
  issues: ValidationIssue[]
}

type SourcePath = { d: string; fill?: string }
type SourceGroup = { id: string; paths: SourcePath[]; rects: Rect[] }
const ALLOWED_PATH_ATTRIBUTES = new Set(['id', 'class', 'd'])

const attributes = (source: string) => {
  const result: Record<string, string> = {}
  for (const match of source.matchAll(/([\w:-]+)="([^"]*)"/g)) result[match[1]] = match[2]
  return result
}

const parseClassFills = (svg: string) => {
  const fills = new Map<string, string>()
  const style = svg.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? ''
  for (const rule of style.matchAll(/\.([\w-]+)\s*\{([^}]*)\}/g)) {
    const fill = rule[2].match(/fill:\s*([^;}\s]+)/)?.[1]
    if (fill) fills.set(rule[1], fill)
  }
  return fills
}

const parseGroups = (svg: string, issues: ValidationIssue[], ignored: Set<string>) => {
  const classFills = parseClassFills(svg)
  const groups: SourceGroup[] = []
  for (const match of svg.matchAll(/<g id="([^"]+)">([\s\S]*?)<\/g>/g)) {
    const id = match[1]
    if (ignored.has(id)) continue
    const content = match[2].replace(/<metadata[^>]*\/>/g, '')
    const paths: SourcePath[] = []
    for (const pathMatch of content.matchAll(/<path\s+([^>]*?)\/?>/g)) {
      const attrs = attributes(pathMatch[1])
      for (const name of Object.keys(attrs)) {
        if (!ALLOWED_PATH_ATTRIBUTES.has(name)) issues.push({ path: id, code: 'unsupported-attribute', message: `Group "${id}" has a path with unsupported attribute "${name}"` })
      }
      if (!attrs.d) continue
      paths.push({ d: attrs.d, fill: attrs.class ? classFills.get(attrs.class) : undefined })
    }
    const rects: Rect[] = []
    for (const rectMatch of content.matchAll(/<rect\s+([^>]*?)\/?>/g)) {
      const attrs = attributes(rectMatch[1])
      const rect = { x: Number(attrs.x ?? 0), y: Number(attrs.y ?? 0), width: Number(attrs.width), height: Number(attrs.height) }
      if (Object.values(rect).every(Number.isFinite)) rects.push(rect)
      else issues.push({ path: id, code: 'invalid-rect', message: `Group "${id}" has a rect with non-numeric geometry` })
    }
    const rest = content.replace(/<path\s+[^>]*?\/?>/g, '').replace(/<rect\s+[^>]*?\/?>/g, '').trim()
    if (rest) issues.push({ path: id, code: 'unsupported-element', message: `Group "${id}" has elements other than paths` })
    groups.push({ id, paths, rects })
  }
  return groups
}

const dimension = (svg: string, name: 'width' | 'height') =>
  Number(svg.match(new RegExp(`<svg[^>]*\\s${name}="([\\d.]+)mm"`))?.[1]) || 0

function unionRects(rects: Rect[]): Rect | undefined {
  if (!rects.length) return undefined
  const minX = Math.min(...rects.map((rect) => rect.x))
  const minY = Math.min(...rects.map((rect) => rect.y))
  const maxX = Math.max(...rects.map((rect) => rect.x + rect.width))
  const maxY = Math.max(...rects.map((rect) => rect.y + rect.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

const ARGUMENTS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, z: 0 }

/** Rectángulo que envuelve los puntos (incluidos los de control) de rutas M/L/H/V/C/S/Q/T/Z. */
export function pathsBounds(paths: string[]): Rect | undefined {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  for (const d of paths) {
    let x = 0
    let y = 0
    let startX = 0
    let startY = 0
    for (const segment of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const command = segment[1]
      const lower = command.toLowerCase()
      const count = ARGUMENTS[lower]
      if (count === undefined) return undefined
      const relative = command === lower
      const values = (segment[2].match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number)
      if (lower === 'z') {
        x = startX
        y = startY
        continue
      }
      for (let index = 0; index + count <= values.length; index += count) {
        const args = values.slice(index, index + count)
        const baseX = relative ? x : 0
        const baseY = relative ? y : 0
        if (lower === 'h') {
          x = baseX + args[0]
          add(x, y)
        } else if (lower === 'v') {
          y = baseY + args[0]
          add(x, y)
        } else {
          for (let point = 0; point < args.length; point += 2) add(baseX + args[point], baseY + args[point + 1])
          x = baseX + args[args.length - 2]
          y = baseY + args[args.length - 1]
        }
        if (lower === 'm') {
          startX = x
          startY = y
        }
      }
    }
  }
  return Number.isFinite(minX) ? { x: minX, y: minY, width: maxX - minX, height: maxY - minY } : undefined
}

export function importCorelSvg(svg: string, spec: CorelTemplateSpec): CorelImport {
  const issues: ValidationIssue[] = []
  const viewBox = svg.match(/<svg[^>]*\sviewBox="([^"]+)"/)?.[1]
  if (!viewBox) issues.push({ path: 'svg', code: 'missing-viewbox', message: 'The SVG has no viewBox' })
  const ignored = new Set(spec.ignoreSources)
  const groups = new Map(parseGroups(svg, issues, ignored).map((group) => [group.id, group]))
  const used = new Set<string>()
  const assets: LayerAssets = {}
  const layers: Layer[] = []

  for (const { sourceId, layer: specLayer, areaFromSource, optional } of spec.layers) {
    let layer = specLayer
    const group = groups.get(sourceId)
    if (!group) {
      if (optional) continue
      issues.push({ path: layer.id, code: 'missing-group', message: `Source group "${sourceId}" not found for layer "${layer.id}"` })
      continue
    }
    used.add(sourceId)
    if (areaFromSource && (layer.kind === 'text' || layer.kind === 'photo')) {
      const boxes = [...group.rects]
      const pathBox = pathsBounds(group.paths.map((path) => path.d))
      if (pathBox) boxes.push(pathBox)
      const area = unionRects(boxes)
      if (!area || area.width <= 0 || area.height <= 0) {
        issues.push({ path: layer.id, code: 'invalid-guide', message: `Guide group "${sourceId}" has no measurable area` })
        continue
      }
      layer = { ...layer, area }
    } else if (group.rects.length) {
      issues.push({ path: layer.id, code: 'unsupported-element', message: `Group "${sourceId}" has rects but layer "${layer.id}" only supports paths` })
      continue
    }
    layers.push(layer)
    if (layer.kind === 'photo' || layer.kind === 'text') continue
    if (layer.kind === 'fixed') {
      const gradient = group.paths.find((path) => path.fill?.startsWith('url('))
      if (gradient) {
        issues.push({ path: layer.id, code: 'fixed-gradient', message: `Fixed layer "${layer.id}" uses a gradient; make it an editable color layer` })
        continue
      }
      assets[layer.id] = group.paths.map((path) => `<path d="${path.d}"${path.fill ? ` fill="${path.fill}"` : ''}/>`).join('')
      continue
    }
    assets[layer.id] = group.paths.map((path) => `<path d="${path.d}"/>`).join('')
  }

  for (const id of groups.keys()) {
    if (!used.has(id)) issues.push({ path: id, code: 'unmapped-group', message: `Source group "${id}" is not mapped to any layer` })
  }

  return {
    template: { id: spec.id, version: spec.version, viewBox: viewBox ?? '', layers },
    assets,
    size: { widthMm: dimension(svg, 'width'), heightMm: dimension(svg, 'height') },
    issues,
  }
}
